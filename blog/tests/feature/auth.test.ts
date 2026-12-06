// Registration, signing in and out, password reset and email verification, through the pages a browser uses.
import assert from 'node:assert/strict'
import { AuthManager } from 'mimarjs/auth'
import { Password } from 'mimarjs/hash'
import { mail, ResetPasswordMail, VerifyEmailMail } from 'mimarjs/mail'
import { TestApplication } from 'mimarjs/testing'
import { users } from 'app/database/factories/user'
import { User } from 'app/models/user'
import { test } from 'app/tests/setup'
import { resetLink, signIn, verificationLink } from 'app/tests/support'

const html = { accept: 'text/html' }
const at = (iso: string) => Temporal.Instant.from(iso)

/** Another browser on the same application: its own cookies. */
const browser = (app: TestApplication) => new TestApplication(app.app, app.clock)

test('registering creates the account, signs it in and mails the verification link', async (app) => {
    const sent = mail.fake()
    ;(await app.get('/register')).assertOk().assertSee('<h1>Register</h1>')
    const response = await app.post('/register', {
        form: { name: 'Ada', email: 'Ada@Example.com', password: 'correct-horse', passwordConfirmation: 'correct-horse' },
    })
    response.assertRedirect('/verify-email')
    const ada = await User.query().where('email', 'ada@example.com').firstOrFail()
    assert.equal(ada.name, 'Ada')
    assert.equal(ada.emailVerifiedAt, null)
    assert.notEqual(String(ada.password), 'correct-horse')
    await app.assertAuthenticated(ada)
    sent.assertSentTimes(VerifyEmailMail, 1)
    assert.ok(sent.sent(VerifyEmailMail)[0]?.hasTo('ada@example.com'))
    ;(await app.get('/verify-email')).assertOk().assertSee('<strong>ada@example.com</strong>')
})

test('registration rejects each bad field, a taken address in any case, and never sends the password back', async (app) => {
    await app.create(users, { email: 'grace@example.com' })
    await app.get('/register')
    const register = (form: Record<string, string>) => app.post('/register', { form, headers: html })
    ;(await register({ name: '', email: 'not-an-address', password: 'short', passwordConfirmation: 'short' }))
        .assertRedirect('/register')
        .assertInvalid({ name: 'required', email: 'valid email', password: 'at least 8' })
    ;(
        await register({ name: 'G', email: 'GRACE@example.com', password: 'long-enough', passwordConfirmation: 'long-enough' })
    ).assertInvalid({
        email: 'already been taken',
    })
    ;(await register({ name: 'G', email: 'g@example.com', password: 'long-enough', passwordConfirmation: 'different' })).assertInvalid({
        password: 'confirmation',
    })
    const page = (await app.get('/register')).assertOk()
    page.assertSee('value="G"').assertDontSee('long-enough').assertDontSee('different')
    await app.assertDatabaseCount(User, 1)
    await app.assertGuest()
})

test('signing in goes back to the page the guest was sent from, and keeps the session in the database', async (app) => {
    const ada = await app.create(users, { email: 'ada@example.com' })
    ;(await app.get('/posts/create')).assertRedirect('/login')
    ;(await app.get('/login')).assertOk().assertSee('<h1>Sign in</h1>')
    ;(await app.post('/login', { form: { email: 'ADA@example.com', password: 'password' } })).assertRedirect('/posts/create')
    await app.assertAuthenticated(ada)
    await app.assertDatabaseHas('sessions', { user_id: ada.id })
    ;(await app.get('/posts/create')).assertOk()
    // Signed in, the guest pages send the user home.
    for (const path of ['/login', '/register', '/forgot-password']) (await app.get(path)).assertRedirect('/')
})

test('a wrong password and an unknown address get the same answer', async (app) => {
    await app.create(users, { email: 'ada@example.com' })
    await app.get('/login')
    const message = { email: 'These credentials do not match our records.' }
    const wrong = await app.post('/login', { form: { email: 'ada@example.com', password: 'wrong-password' }, headers: html })
    wrong.assertRedirect('/login').assertInvalid(message)
    const unknown = await app.post('/login', { form: { email: 'nobody@example.com', password: 'wrong-password' }, headers: html })
    unknown.assertRedirect('/login').assertInvalid(message)
    await app.assertGuest()
    ;(await app.get('/login')).assertSee('value="nobody@example.com"').assertDontSee('wrong-password')
    // A short password is checked like any other: the length of the right one is not given away.
    ;(await app.post('/login', { form: { email: 'ada@example.com', password: 'x' } })).assertInvalid(message)
})

test('after five wrong tries for an address, one more every 12 seconds, even with the right password', async (app) => {
    app.freezeTime(at('2026-06-01T12:00:00Z'))
    await app.create(users, { email: 'ada@example.com' })
    const attempt = (password: string) => app.post('/login', { form: { email: 'ada@example.com', password } })
    for (let i = 0; i < 5; i++) (await attempt('wrong-password')).assertInvalid({ email: 'do not match' })
    ;(await attempt('password')).assertInvalid({ email: 'Too many sign-in attempts. Try again in 12 seconds.' })
    await app.assertGuest()
    app.travel('12 seconds')
    ;(await attempt('password')).assertRedirect('/')
    await app.assertAuthenticated()
})

test('“remember me” sets a long-lived cookie; signing out ends the session and clears it', async (app) => {
    await app.create(users, { email: 'ada@example.com' })
    const cookie = app.resolve(AuthManager).rememberCookie
    const remembered = await app.post('/login', { form: { email: 'ada@example.com', password: 'password', remember: 1 } })
    remembered.assertRedirect('/').assertCookie(cookie)
    const out = await app.post('/logout')
    out.assertRedirect('/').assertCookieExpired(cookie)
    await app.assertGuest()
    ;(await app.get('/settings')).assertRedirect('/login')
})

test('a password reset link goes to the account’s address only, and the answer never tells which addresses have one', async (app) => {
    const sent = mail.fake()
    await app.create(users, { name: 'Ada', email: 'ada@example.com' })
    ;(await app.get('/forgot-password')).assertOk()
    const status = 'If an account has that address, a link to reset its password is on its way.'
    const known = await app.post('/forgot-password', { form: { email: 'Ada@example.com' } })
    known.assertRedirect('/forgot-password').assertFlash('status', status)
    const unknown = await app.post('/forgot-password', { form: { email: 'nobody@example.com' } })
    unknown.assertRedirect('/forgot-password').assertFlash('status', status)
    sent.assertSentTimes(ResetPasswordMail, 1)
    const [message] = sent.sent(ResetPasswordMail)
    assert.ok(message !== undefined)
    assert.ok(message.hasTo('ada@example.com'))
    assert.match(message.data.url, /^http:\/\/localhost(:\d+)?\/reset-password\/[\w-]{43}\?email=ada%40example\.com$/)
})

test('the reset link sets a new password once; other devices are signed out', async (app) => {
    app.freezeTime()
    const sent = mail.fake()
    await app.create(users, { email: 'ada@example.com' })
    const laptop = browser(app)
    await signIn(laptop, 'ada@example.com')
    await app.post('/forgot-password', { form: { email: 'ada@example.com' } })
    const link = resetLink(sent)
    const token = new URL(link, 'http://localhost').pathname.split('/').at(-1)!
    ;(await app.get(link)).assertOk().assertSee('<h1>Choose a new password</h1>').assertSee(`value="${token}"`)

    const form = { token, email: 'ada@example.com', password: 'a-new-password', passwordConfirmation: 'a-new-password' }
    const reset = await app.post('/reset-password', { form })
    reset.assertRedirect('/login').assertFlash('status', 'Your password has been changed. Sign in with the new one.')
    await signIn(app, 'ada@example.com', 'a-new-password')
    ;(await browser(app).post('/login', { form: { email: 'ada@example.com', password: 'password' } })).assertInvalid('email')
    ;(await laptop.get('/settings')).assertRedirect('/login')

    // Used once, the token is gone.
    const again = await browser(app).post('/reset-password', {
        form: { ...form, password: 'third-password', passwordConfirmation: 'third-password' },
    })
    again.assertInvalid({ email: 'This password reset token is invalid.' })
    ;(await browser(app).get(link)).assertOk().assertSee('<h1>This link no longer works</h1>')
})

test('a reset link stops working after an hour; a wrong token or address fails like an unknown one', async (app) => {
    app.freezeTime()
    const sent = mail.fake()
    await app.create(users, { email: 'ada@example.com' })
    await app.post('/forgot-password', { form: { email: 'ada@example.com' } })
    const token = new URL(resetLink(sent), 'http://localhost').pathname.split('/').at(-1)!
    const reset = (fields: { token: string; email: string }) =>
        app.post('/reset-password', { form: { ...fields, password: 'a-new-password', passwordConfirmation: 'a-new-password' } })
    const message = { email: 'This password reset token is invalid.' }
    ;(await reset({ token: `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`, email: 'ada@example.com' })).assertInvalid(message)
    ;(await reset({ token, email: 'nobody@example.com' })).assertInvalid(message)
    ;(await reset({ token, email: 'ada@example.com' })).assertValid().assertRedirect('/login')

    await app.post('/forgot-password', { form: { email: 'ada@example.com' } })
    app.travel('61 seconds')
    ;(await app.post('/forgot-password', { form: { email: 'ada@example.com' } })).assertRedirect()
    const latest = new URL(resetLink(sent), 'http://localhost').pathname.split('/').at(-1)!
    app.travel('61 minutes')
    ;(await app.get(`/reset-password/${latest}?email=ada%40example.com`)).assertSee('<h1>This link no longer works</h1>')
    ;(await reset({ token: latest, email: 'ada@example.com' })).assertInvalid(message)
})

test('an unverified user is sent to verify before writing; the link verifies the address', async (app) => {
    app.freezeTime()
    const sent = mail.fake()
    const ada = await app.create(users, { email: 'ada@example.com', emailVerifiedAt: null })
    await signIn(app, 'ada@example.com')
    ;(await app.get('/posts/create')).assertRedirect('/verify-email')
    ;(await app.post('/posts', { form: { title: 'T', slug: 't', body: 'B' } })).assertRedirect('/verify-email')
    ;(await app.post('/posts', { json: { title: 'T', slug: 't', body: 'B' } }))
        .assertForbidden()
        .assertJson({ message: 'Your email address is not verified.' })

    await app.get('/verify-email')
    const resend = await app.post('/email/verification-notification')
    resend.assertRedirect('/verify-email').assertFlash('status', 'A new link is on its way.')
    ;(await app.post('/email/verification-notification')).assertFlash('status', 'A link went out less than a minute ago: check your inbox.')
    sent.assertSentTimes(VerifyEmailMail, 1)

    ;(await app.get(verificationLink(sent))).assertRedirect('/posts/create').assertFlash('status', 'Your email address is verified.')
    assert.ok((await User.find(ada.id))?.hasVerifiedEmail())
    ;(await app.get('/posts/create')).assertOk()
    ;(await app.get('/verify-email')).assertRedirect('/')
})

test('a verification link that was altered, has expired, or is another user’s does not verify (403)', async (app) => {
    app.freezeTime()
    const sent = mail.fake()
    const ada = await app.create(users, { email: 'ada@example.com', emailVerifiedAt: null })
    await app.create(users, { email: 'grace@example.com', emailVerifiedAt: null })
    await signIn(app, 'ada@example.com')
    await app.post('/email/verification-notification')
    const link = verificationLink(sent)
    const altered = link.replace(/signature=./, (match) => (match.endsWith('a') ? 'signature=b' : 'signature=a'))
    ;(await app.get(altered)).assertForbidden()

    const grace = browser(app)
    await signIn(grace, 'grace@example.com')
    ;(await grace.get(link)).assertForbidden()

    app.travel('61 minutes')
    ;(await app.get(link)).assertForbidden()
    assert.equal((await User.find(ada.id))?.emailVerifiedAt, null)
})

test('a guest who opens the link signs in first, and comes back to it', async (app) => {
    app.freezeTime()
    const sent = mail.fake()
    const ada = await app.create(users, { email: 'ada@example.com', emailVerifiedAt: null })
    await signIn(app, 'ada@example.com')
    await app.post('/email/verification-notification')
    const link = verificationLink(sent)
    const phone = browser(app)
    ;(await phone.get(link)).assertRedirect('/login')
    ;(await phone.post('/login', { form: { email: 'ada@example.com', password: 'password' } })).assertRedirect(link)
    ;(await phone.get(link)).assertRedirect('/')
    assert.ok((await User.find(ada.id))?.hasVerifiedEmail())
})

test('a user made with a Password from a seeder or a console command can sign in', async (app) => {
    await User.create({ name: 'Linus', email: 'linus@example.com', password: new Password('from-the-console') })
    await signIn(app, 'linus@example.com', 'from-the-console')
})
