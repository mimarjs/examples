import assert from 'node:assert/strict'
import { comments } from 'app/database/factories/comment'
import { posts } from 'app/database/factories/post'
import { tags } from 'app/database/factories/tag'
import { users } from 'app/database/factories/user'
import { ApiToken } from 'app/models/api-token'
import { Comment } from 'app/models/comment'
import { Post } from 'app/models/post'
import type { User } from 'app/models/user'
import { test } from 'app/tests/setup'

const at = (iso: string) => Temporal.Instant.from(iso)

/** A token for `user`, as the settings page makes one. */
async function tokenFor(user: User): Promise<string> {
    return (await ApiToken.issue(user, 'tests')).plain
}

test('GET /api/posts pages the published posts, with their author, tags and comment count', async (app) => {
    app.freezeTime(at('2026-06-01T12:00:00Z'))
    const ada = await app.create(users, { name: 'Ada' })
    const post = await app.create(posts, { userId: ada.id, title: 'Hello', slug: 'hello', publishedAt: at('2026-05-01T09:00:00Z') })
    await app.create(posts, { userId: ada.id, publishedAt: null })
    await app.createMany(comments, 3, { postId: post.id })
    await post.related('tags').attach([(await app.create(tags, { name: 'Node', slug: 'node' })).id])

    const response = (await app.get('/api/posts')).assertOk()
    response.assertJson({ total: 1, perPage: 15, currentPage: 1, lastPage: 1 })
    response.assertJsonPath('data.0.slug', 'hello')
    response.assertJsonPath('data.0.publishedAt', '2026-05-01T09:00:00Z')
    response.assertJsonPath('data.0.author.name', 'Ada')
    response.assertJsonPath('data.0.tags.0.slug', 'node')
    response.assertJsonPath('data.0.commentsCount', 3)
    // An author's address, password and tokens stay out of the API.
    assert.deepEqual(Object.keys(response.json<{ data: { author: object }[] }>().data[0]!.author).sort(), [
        'createdAt',
        'id',
        'name',
        'updatedAt',
    ])
})

test('the list filters by tag and by author, its page links keep the filters, and a mangled filter is ignored', async (app) => {
    const [ada, grace] = [await app.create(users), await app.create(users)]
    const node = await app.create(tags, { slug: 'node' })
    for (const post of await app.createMany(posts, 16, { userId: ada.id })) await post.related('tags').attach([node.id])
    await app.createMany(posts, 2, { userId: grace.id })

    const tagged = (await app.get('/api/posts', { query: { tag: 'node' } })).assertOk().assertJson({ total: 16, lastPage: 2 })
    assert.match(tagged.json<{ nextPageUrl: string }>().nextPageUrl, /tag=node/)
    ;(await app.get('/api/posts', { query: { author: grace.id } })).assertJson({ total: 2 })
    ;(await app.get('/api/posts', { query: { tag: 'node', author: grace.id } })).assertJson({ total: 0, data: [] })
    ;(await app.get('/api/posts', { query: { author: 'ada' } })).assertOk().assertJson({ total: 18 })
})

test('the list runs the same four queries for any number of posts: no N+1', async (app) => {
    const authors = await app.createMany(users, 3)
    const topics = await app.createMany(tags, 3)
    for (const [index, post] of (await app.createMany(posts, 15, { userId: authors[0]!.id })).entries()) {
        await post.related('tags').attach([topics[index % 3]!.id])
        await post.update({ userId: authors[index % 3]!.id })
        await app.create(comments, { postId: post.id })
    }
    // the page count, the posts with their comment counts, their authors, their tags
    await app.expectQueryCount(4, () => app.get('/api/posts'))
})

test('POST /api/posts creates a post by the token’s user: 201 with the post and its address', async (app) => {
    const ada = await app.create(users, { name: 'Ada' })
    const response = await app.withToken(await tokenFor(ada)).post('/api/posts', {
        json: { title: 'Hello', slug: 'hello', body: 'Text.', tags: 'Node, Databases', publish: true },
    })
    response.assertCreated().assertHeader('location', '/api/posts/hello')
    response.assertJsonPath('data.title', 'Hello').assertJsonPath('data.author.name', 'Ada')
    assert.deepEqual(
        response
            .json<{ data: { tags: { slug: string }[] } }>()
            .data.tags.map((tag) => tag.slug)
            .sort(),
        ['databases', 'node'],
    )
    await app.assertDatabaseHas(Post, { slug: 'hello', userId: ada.id })
    ;(await app.get('/api/posts/hello')).assertOk().assertJsonPath('data.title', 'Hello')
})

test('POST /api/posts answers 422 with the errors by field', async (app) => {
    await app.create(posts, { slug: 'taken' })
    const client = app.withToken(await tokenFor(await app.create(users)))
    const response = await client.post('/api/posts', { json: { title: '', slug: 'taken', body: 'Text' } })
    response.assertUnprocessable().assertInvalid({ title: 'required', slug: 'taken' })
    ;(await client.post('/api/posts', { json: { title: 'T', slug: 'Bad Slug', body: '' } })).assertInvalid({
        slug: 'lowercase letters',
        body: 'required',
    })
    await app.assertDatabaseCount(Post, 1)
})

test('PUT /api/posts/{slug} replaces the author’s post; DELETE removes it with its comments', async (app) => {
    const post = await app.create(posts, { slug: 'hello', title: 'Hello' })
    await app.createMany(comments, 2, { postId: post.id })
    const author = app.withToken(await tokenFor((await post.related('author').first())!))
    const updated = await author.put('/api/posts/hello', {
        json: { title: 'Hello again', slug: 'hello-again', body: 'New.', tags: 'Testing', publish: true },
    })
    updated.assertOk().assertJsonPath('data.slug', 'hello-again').assertJsonPath('data.tags.0.name', 'Testing')
    await app.assertDatabaseHas(Post, { id: post.id, title: 'Hello again', slug: 'hello-again' })
    ;(await app.get('/api/posts/hello')).assertNotFound()

    ;(await author.delete('/api/posts/hello-again')).assertNoContent()
    await app.assertModelMissing(post)
    await app.assertDatabaseEmpty(Comment)
    ;(await author.delete('/api/posts/hello-again')).assertNotFound()
})

test('a published post’s comments are listed oldest first with their writers, and a token adds one', async (app) => {
    app.freezeTime(at('2026-06-01T12:00:00Z'))
    const post = await app.create(posts, { slug: 'hello', publishedAt: at('2026-05-01T00:00:00Z') })
    const [first, second] = [await app.create(users, { name: 'First' }), await app.create(users, { name: 'Second' })]
    await app.create(comments, { postId: post.id, userId: first.id })
    app.freezeTime(at('2026-06-01T12:00:01Z'))
    await app.create(comments, { postId: post.id, userId: second.id })

    const listed = (await app.get('/api/posts/hello/comments')).assertOk().assertJson({ total: 2, perPage: 20 })
    listed.assertJsonPath('data.0.author.name', 'First').assertJsonPath('data.1.author.name', 'Second')
    const ada = await app.create(users, { name: 'Ada' })
    const client = app.withToken(await tokenFor(ada))
    const added = await client.post('/api/posts/hello/comments', { json: { body: 'Nice.' } })
    added.assertCreated().assertJsonPath('data.author.name', 'Ada').assertJsonPath('data.postId', post.id)
    await app.assertDatabaseHas(Comment, { postId: post.id, userId: ada.id, body: 'Nice.' })
    ;(await client.post('/api/posts/hello/comments', { json: {} })).assertInvalid('body')

    const draft = await app.create(posts, { publishedAt: null })
    ;(await app.get(`/api/posts/${draft.slug}/comments`)).assertNotFound()
    ;(await client.post(`/api/posts/${draft.slug}/comments`, { json: { body: 'Early!' } })).assertNotFound()
})

test('DELETE /api/posts/{slug}/comments/{id} is for the comment’s writer and the post’s author', async (app) => {
    const [ada, grace, linus] = [await app.create(users), await app.create(users), await app.create(users)]
    const post = await app.create(posts, { userId: ada.id, slug: 'hello' })
    const [first, second] = await app.createMany(comments, 2, { postId: post.id, userId: grace.id })
    const stranger = await app.withToken(await tokenFor(linus)).delete(`/api/posts/hello/comments/${first!.id}`)
    stranger.assertForbidden().assertJson({ message: 'Only its writer or the post’s author can delete this comment.' })
    ;(await app.withToken(await tokenFor(grace)).delete(`/api/posts/hello/comments/${first!.id}`)).assertNoContent()
    ;(await app.withToken(await tokenFor(ada)).delete(`/api/posts/hello/comments/${second!.id}`)).assertNoContent()
    await app.assertDatabaseEmpty(Comment)
})

test('GET /api/user names the token’s user, with the address only they see', async (app) => {
    const ada = await app.create(users, { name: 'Ada', email: 'ada@example.com' })
    const response = (await app.withToken(await tokenFor(ada)).get('/api/user')).assertOk()
    response.assertJson({ data: { id: ada.id, name: 'Ada', email: 'ada@example.com' } })
})

test('GET /api/tags lists the tags by name, with how many posts carry each', async (app) => {
    const [node, art] = [await app.create(tags, { name: 'Node', slug: 'node' }), await app.create(tags, { name: 'Art', slug: 'art' })]
    for (const post of await app.createMany(posts, 2)) await post.related('tags').attach([node.id])
    const response = (await app.get('/api/tags')).assertOk()
    response.assertJson({
        data: [
            { id: art.id, name: 'Art', postsCount: 0 },
            { id: node.id, name: 'Node', postsCount: 2 },
        ],
    })
})

test('GET /api/stats/authors counts each author’s published posts and their comments, through Kysely', async (app) => {
    const [ada, grace] = [await app.create(users, { name: 'Ada' }), await app.create(users, { name: 'Grace' })]
    const [first, second] = await app.createMany(posts, 2, { userId: ada.id })
    await app.createMany(comments, 3, { postId: first!.id, userId: grace.id })
    await app.create(comments, { postId: second!.id, userId: grace.id })
    const draft = await app.create(posts, { userId: ada.id, publishedAt: null })
    await app.createMany(comments, 2, { postId: draft.id, userId: ada.id })

    const response = await app.expectQueryCount(1, () => app.get('/api/stats/authors'))
    response.assertOk().assertExactJson({
        data: [
            { id: ada.id, name: 'Ada', posts: 2, comments: 4 },
            { id: grace.id, name: 'Grace', posts: 0, comments: 0 },
        ],
    })
})
