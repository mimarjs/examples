// API tokens from the settings page: shown once, stored as a hash, used as a bearer token, revoked by their owner.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { users } from 'app/database/factories/user'
import { ApiToken } from 'app/models/api-token'
import { test } from 'app/tests/setup'

test('the settings page makes a token, shows it once, and keeps only its hash', async (app) => {
    const now = app.freezeTime(Temporal.Instant.from('2026-06-01T12:00:00Z'))
    const ada = await app.create(users, { name: 'Ada', email: 'ada@example.com' })
    const client = app.actingAs(ada)
    ;(await client.get('/settings')).assertOk().assertSee('ada@example.com').assertSee('No tokens yet.')
    ;(await client.post('/settings/tokens', { form: { name: 'laptop' } })).assertRedirect('/settings')

    const page = (await client.get('/settings')).assertOk()
    const plain = /Your new token: <code>([^<]+)<\/code>/.exec(page.text)?.[1]
    assert.ok(plain !== undefined, 'the page shows the new token')
    assert.match(plain, /^[0-9a-f]{12}\.[\w-]{43}$/)
    const token = await ApiToken.query().where('userId', ada.id).firstOrFail()
    assert.equal(token.name, 'laptop')
    assert.equal(token.prefix, plain.split('.')[0])
    assert.equal(token.hash, createHash('sha256').update(plain).digest('hex'))
    assert.equal(token.lastUsedAt, null)
    page.assertSee(`<code>${token.prefix}…</code>`)
    ;(await client.get('/settings')).assertDontSee(plain).assertSee('<td>laptop</td>')

    app.travel('1 hour')
    ;(await app.withToken(plain).get('/api/user')).assertOk().assertJson({ data: { id: ada.id, email: 'ada@example.com' } })
    assert.equal((await ApiToken.find(token.id))?.lastUsedAt?.epochMilliseconds, now.add({ hours: 1 }).epochMilliseconds)
})

test('a token needs a name', async (app) => {
    const client = app.actingAs(await app.create(users))
    await client.get('/settings')
    ;(await client.post('/settings/tokens', { form: { name: '' }, headers: { accept: 'text/html' } }))
        .assertRedirect('/settings')
        .assertInvalid({ name: 'required' })
    ;(await client.get('/settings')).assertSee('<p class="error" id="name-error">The token name field is required.</p>')
    ;(await client.post('/settings/tokens', { form: { name: 'x'.repeat(81) } })).assertInvalid({ name: '80' })
    await app.assertDatabaseEmpty(ApiToken)
})

test('its owner revokes a token, and it stops working at once', async (app) => {
    const ada = await app.create(users)
    const { token, plain } = await ApiToken.issue(ada, 'laptop')
    const response = await app.actingAs(ada).delete(`/settings/tokens/${token.id}`)
    response.assertRedirect('/settings').assertFlash('status', 'Revoked “laptop”.')
    await app.assertModelMissing(token)
    ;(await app.withToken(plain).get('/api/user')).assertUnauthorized()
})
