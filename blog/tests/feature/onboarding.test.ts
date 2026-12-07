import assert from 'node:assert/strict'
import { mail, VerifyEmailMail } from 'mimarjs/mail'
import { workflow } from 'mimarjs/workflow'
import { posts } from 'app/database/factories/post'
import { users } from 'app/database/factories/user'
import { FirstPostMail } from 'app/mail/first-post'
import { WelcomeMail } from 'app/mail/welcome'
import { User } from 'app/models/user'
import { test } from 'app/tests/setup'
import { verificationLink } from 'app/tests/support'
import { emailVerified, OnboardUser } from 'app/workflows/onboard-user'

const at = (iso: string) => Temporal.Instant.from(iso)
const register = { name: 'Ada', email: 'ada@example.com', password: 'correct-horse', passwordConfirmation: 'correct-horse' }

// The onboarding workflow (app/workflows/onboard-user.ts): a welcome mail, a wait for the verification link, then,
// three days on, a mail that helps a user who has published nothing write a first post.

test('registering starts the onboarding, which owns the verification token from its start', async (app) => {
    const started = workflow.fake()
    const mails = mail.fake()
    ;(await app.post('/register', { form: register })).assertRedirect('/verify-email')
    const ada = await User.query().where('email', 'ada@example.com').firstOrFail()
    started.assertStartedTimes(OnboardUser, 1)
    started.assertStarted(OnboardUser, (input, run) => input.userId === ada.id && run.claim.includes(emailVerified(ada.id).key))
    // The fake ran nothing: only the verification link was mailed.
    mails.assertNotSent(WelcomeMail)
    mails.assertSentTimes(VerifyEmailMail, 1)
})

test('a user who verifies and publishes nothing gets the first-post mail three days later', async (app) => {
    app.freezeTime(at('2026-06-01T09:00:00Z'))
    const mails = mail.fake()
    const ada = await app.create(users, { name: 'Ada', email: 'ada@example.com', emailVerifiedAt: null })
    const run = await app.runWorkflow(OnboardUser, { userId: ada.id }, { claim: [emailVerified(ada.id)] })
    run.assertWaitingFor(emailVerified(ada.id)).assertStepRan('send the welcome mail')
    mails.assertSentTimes(WelcomeMail, 1)
    assert.ok(mails.sent(WelcomeMail)[0]!.hasTo('ada@example.com'))

    await run.resume(emailVerified(ada.id), true)
    run.assertSleeping().assertStepNotRan('count the published posts')
    app.travel('2 days')
    await run.advance()
    run.assertSleeping()

    app.travel('1 day')
    await run.advance()
    run.assertCompleted({ verified: true, tips: true }).assertStepRanTimes('send the first-post tips', 1)
    mails.assertSentTimes(FirstPostMail, 1)
    const [tips] = mails.sent(FirstPostMail)
    assert.ok(tips!.hasTo('ada@example.com'))
    assert.equal(tips!.data.name, 'Ada')
    assert.match(tips!.data.url, /\/posts\/create$/)
})

test('a user who has published a post by then gets no first-post mail', async (app) => {
    app.freezeTime(at('2026-06-01T09:00:00Z'))
    const mails = mail.fake()
    const ada = await app.create(users, { emailVerifiedAt: null })
    const run = await app.runWorkflow(OnboardUser, { userId: ada.id }, { claim: [emailVerified(ada.id)] })
    await run.resume(emailVerified(ada.id), true)
    await app.create(posts, { userId: ada.id, publishedAt: at('2026-06-02T09:00:00Z') })

    app.travel('3 days')
    await run.advance()
    run.assertCompleted({ verified: true, tips: false }).assertStepNotRan('send the first-post tips')
    mails.assertNotSent(FirstPostMail)
})

test('a user who does not verify within a week gets nothing more', async (app) => {
    app.freezeTime(at('2026-06-01T09:00:00Z'))
    const mails = mail.fake()
    const ada = await app.create(users, { emailVerifiedAt: null })
    const run = await app.runWorkflow(OnboardUser, { userId: ada.id }, { claim: [emailVerified(ada.id)] })
    app.travel('6 days')
    await run.advance()
    run.assertWaitingFor(emailVerified(ada.id))

    app.travel('1 day')
    await run.advance()
    run.assertCompleted({ verified: false, tips: false }).assertStepNotRan('count the published posts')
    mails.assertSentTimes(WelcomeMail, 1)
    mails.assertNotSent(FirstPostMail)
})

test('through the form, the link and a worker: the run waits in the database between its advances', {
    env: { QUEUE_CONNECTION: 'database', WORKFLOW_STORE: 'database' },
}, async (app) => {
    app.freezeTime(at('2026-06-01T09:00:00Z'))
    const mails = mail.fake()
    await app.get('/register')
    ;(await app.post('/register', { form: register })).assertRedirect('/verify-email')
    // The registration did not wait for the welcome mail: the run's first advance waits for a worker.
    mails.assertNotSent(WelcomeMail)
    const ada = await User.query().where('email', 'ada@example.com').firstOrFail()
    const [started] = await workflow.list({ name: 'users.onboard' })
    assert.ok(started)
    assert.equal(started.status, 'pending')
    const id = started.id

    await app.work({ stopWhenEmpty: true })
    mails.assertSentTimes(WelcomeMail, 1)
    assert.deepEqual((await workflow.find(id))?.waitingFor, [emailVerified(ada.id).key])

    ;(await app.get(verificationLink(mails))).assertRedirect('/')
    // The link delivered the value, and queued the run's next advance: it sleeps once the worker has run it.
    await app.work({ stopWhenEmpty: true })
    const sleeping = await workflow.find(id)
    assert.equal(sleeping?.status, 'waiting')
    assert.deepEqual(sleeping?.waitingFor, [])
    assert.equal(sleeping?.wakeAt?.toString(), '2026-06-04T09:00:00Z')

    app.travel('3 days')
    await app.work({ stopWhenEmpty: true })
    const ended = await workflow.find(id)
    assert.equal(ended?.status, 'completed')
    assert.deepEqual(ended?.output, { verified: true, tips: true })
    mails.assertSentTimes(FirstPostMail, 1)
    await app.assertDatabaseHas('workflow_runs', { id, status: 'completed' })
})
