import assert from 'node:assert/strict'
import { mail } from 'mimarjs/mail'
import { comments } from 'app/database/factories/comment'
import { posts } from 'app/database/factories/post'
import { users } from 'app/database/factories/user'
import { NewCommentMail } from 'app/mail/new-comment'
import { ApiToken } from 'app/models/api-token'
import { Post } from 'app/models/post'
import type { User } from 'app/models/user'
import { test } from 'app/tests/setup'

const at = (iso: string) => Temporal.Instant.from(iso)

async function tokenFor(user: User): Promise<string> {
    return (await ApiToken.issue(user, 'tests')).plain
}

// The work done outside a request: the mail about a new comment (a queued job), the cached post list, and the nightly
// pruning of old drafts (a scheduled command).

test('a comment queues a job, and a worker mails the post’s author', { env: { QUEUE_CONNECTION: 'database' } }, async (app) => {
    const mails = mail.fake()
    const ada = await app.create(users, { name: 'Ada', email: 'ada@example.com' })
    await app.create(posts, { userId: ada.id, title: 'Hello', slug: 'hello', publishedAt: at('2026-05-01T09:00:00Z') })
    const grace = await app.create(users, { name: 'Grace' })

    const client = app.withToken(await tokenFor(grace))
    ;(await client.post('/api/posts/hello/comments', { json: { body: 'A fine post.' } })).assertCreated()
    // The response did not wait for the mail: the job waits in the database for a worker.
    mails.assertNothingSent()
    await app.assertDatabaseCount('jobs', 1)

    const result = await app.work({ stopWhenEmpty: true })
    assert.equal(result.stop, 'empty')
    await app.assertDatabaseEmpty('jobs')
    mails.assertSentTimes(NewCommentMail, 1)
    const [sent] = mails.sent(NewCommentMail)
    assert.ok(sent!.hasTo('ada@example.com'))
    assert.equal(sent!.subject, 'New comment on “Hello”')
    assert.equal(sent!.data.commenter, 'Grace')
    assert.match(sent!.data.postUrl, /\/posts\/hello$/)
    assert.match(sent!.text, /A fine post\./)
})

test('the comment form dispatches the job too; an author’s comment on their own post sends no mail', async (app) => {
    // Tests run jobs on the sync connection, as they are dispatched.
    const mails = mail.fake()
    const ada = await app.create(users)
    await app.create(posts, { userId: ada.id, slug: 'hello', publishedAt: at('2026-05-01T09:00:00Z') })

    ;(await app.actingAs(ada).post('/posts/hello/comments', { form: { body: 'Thanks, all.' } })).assertRedirect('/posts/hello')
    mails.assertNothingSent()
    ;(await app.actingAs(await app.create(users)).post('/posts/hello/comments', { form: { body: 'Nice.' } })).assertRedirect()
    mails.assertSentTimes(NewCommentMail, 1)
    assert.ok(mails.sent(NewCommentMail)[0]!.hasTo(ada.email))
})

test('the API’s post list is cached, and a new post or comment clears it', async (app) => {
    const post = await app.create(posts, { slug: 'first', publishedAt: at('2026-05-01T09:00:00Z') })
    ;(await app.get('/api/posts')).assertOk().assertJson({ total: 1 })
    // The second read runs no query: the page comes from the cache.
    await app.expectQueryCount(0, async () => (await app.get('/api/posts')).assertJson({ total: 1 }))

    await app.create(posts, { publishedAt: at('2026-05-02T09:00:00Z') })
    ;(await app.get('/api/posts')).assertJson({ total: 2 })

    await app.create(comments, { postId: post.id })
    ;(await app.get('/api/posts')).assertJsonPath('data.1.slug', 'first').assertJsonPath('data.1.commentsCount', 1)
})

test('every night at 03:00 the schedule deletes the drafts untouched for 90 days', async (app) => {
    app.freezeTime(at('2026-01-10T12:00:00Z'))
    const stale = await app.create(posts, { publishedAt: null })
    const published = await app.create(posts, { publishedAt: at('2026-01-10T12:00:00Z') })
    app.freezeTime(at('2026-05-01T12:00:00Z'))
    const recent = await app.create(posts, { publishedAt: null })

    // workflow:recover runs every five minutes, beside the nightly tasks.
    assert.deepEqual(await app.runSchedule('2026-06-01T02:00:00Z'), ['workflow:recover'])
    assert.deepEqual(await app.runSchedule('2026-06-01T02:01:00Z'), [])
    app.freezeTime(at('2026-06-01T03:00:00Z'))
    assert.deepEqual(await app.runSchedule(), ['drafts:prune', 'workflow:recover'])
    assert.deepEqual(await app.runSchedule('2026-06-01T03:30:00Z'), ['workflow:recover', 'workflow:prune --hours=168'])
    await app.assertModelMissing(stale)
    await app.assertModelExists(recent)
    await app.assertModelExists(published)
})

test('drafts:prune takes another number of days', async (app) => {
    app.freezeTime(at('2026-05-01T12:00:00Z'))
    await app.create(posts, { publishedAt: null })
    app.freezeTime(at('2026-06-01T12:00:00Z'))

    ;(await app.command('drafts:prune')).assertSuccessful().assertOutputContains('Deleted 0 drafts not changed for 90 days.')
    ;(await app.command('drafts:prune --days=30')).assertOutputContains('Deleted 1 draft not changed for 30 days.')
    await app.assertDatabaseEmpty(Post)
})
