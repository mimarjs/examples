// Who may reach each route that changes or reveals an account's data: a guest is sent to sign in (401 for JSON and the
// API), a user whose address is not verified is sent to verify it, a user who may not gets 403, or 404 for another
// user's draft or token, and nothing changes. Invalid input and the happy paths are in the files for each feature.
import { comments } from 'app/database/factories/comment'
import { posts } from 'app/database/factories/post'
import { users } from 'app/database/factories/user'
import { ApiToken } from 'app/models/api-token'
import type { Comment } from 'app/models/comment'
import { Post } from 'app/models/post'
import type { User } from 'app/models/user'
import type { TestApplication } from 'mimarjs/testing'
import { test } from 'app/tests/setup'
import { signIn } from 'app/tests/support'

const html = { accept: 'text/html' }
const asJson = { accept: 'application/json' }

interface World {
    readonly ada: User
    readonly grace: User
    readonly published: Post
    readonly draft: Post
    readonly comment: Comment
    readonly token: ApiToken
    readonly plain: string
}

/** Ada's posts, a published one and a draft, her comment, and her API token; Grace, who owns none of it. */
async function world(app: TestApplication): Promise<World> {
    const ada = await app.create(users, { name: 'Ada' })
    const grace = await app.create(users, { name: 'Grace' })
    const published = await app.create(posts, { userId: ada.id, slug: 'published' })
    const draft = await app.create(posts, { userId: ada.id, slug: 'draft', publishedAt: null })
    const comment = await app.create(comments, { postId: published.id, userId: ada.id })
    const { token, plain } = await ApiToken.issue(ada, 'laptop')
    return { ada, grace, published, draft, comment, token, plain }
}

type Method = 'get' | 'post' | 'put' | 'delete'
type Route = readonly [Method, (world: World) => string]

/** The pages for any signed-in user. */
const accountRoutes: readonly Route[] = [
    ['post', () => '/logout'],
    ['get', () => '/verify-email'],
    ['post', () => '/email/verification-notification'],
    ['get', (w) => `/verify-email/${w.ada.id}/0000`],
    ['get', () => '/settings'],
    ['post', () => '/settings/tokens'],
    ['delete', (w) => `/settings/tokens/${w.token.id}`],
]

/** The pages that write, for verified users. */
const writingRoutes: readonly Route[] = [
    ['get', () => '/your-posts'],
    ['get', () => '/posts/create'],
    ['post', () => '/posts'],
    ['get', (w) => `/posts/${w.published.slug}/edit`],
    ['put', (w) => `/posts/${w.published.slug}`],
    ['delete', (w) => `/posts/${w.published.slug}`],
    ['post', (w) => `/posts/${w.published.slug}/comments`],
    ['delete', (w) => `/posts/${w.published.slug}/comments/${w.comment.id}`],
]

/** The API routes that take a token. */
const apiRoutes: readonly Route[] = [
    ['get', () => '/api/user'],
    ['post', () => '/api/posts'],
    ['put', (w) => `/api/posts/${w.published.slug}`],
    ['delete', (w) => `/api/posts/${w.published.slug}`],
    ['post', (w) => `/api/posts/${w.published.slug}/comments`],
    ['delete', (w) => `/api/posts/${w.published.slug}/comments/${w.comment.id}`],
]

/** Nothing was written: the posts, the comment and the token are as `world()` made them. */
async function unchanged(app: TestApplication, w: World): Promise<void> {
    await app.assertDatabaseCount(Post, 2)
    await app.assertDatabaseHas(Post, { id: w.published.id, title: w.published.title, userId: w.ada.id })
    await app.assertModelExists(w.comment)
    await app.assertModelExists(w.token)
}

test('a guest is sent to sign in from every page that needs an account, and gets 401 as JSON', async (app) => {
    const w = await world(app)
    for (const [method, path] of [...accountRoutes, ...writingRoutes]) {
        ;(await app[method](path(w), { headers: html })).assertRedirect('/login')
        ;(await app[method](path(w), { headers: asJson })).assertUnauthorized().assertJson({ message: 'Unauthenticated.' })
    }
    await unchanged(app, w)
})

test('a user whose address is not verified is sent to verify it before writing, and gets 403 as JSON', async (app) => {
    const w = await world(app)
    const unverified = app.actingAs(await app.create(users, { emailVerifiedAt: null }))
    for (const [method, path] of writingRoutes) {
        ;(await unverified[method](path(w), { headers: html })).assertRedirect('/verify-email')
        ;(await unverified[method](path(w), { headers: asJson }))
            .assertForbidden()
            .assertJson({ message: 'Your email address is not verified.' })
    }
    ;(await unverified.get('/settings')).assertOk()
    await unchanged(app, w)
})

test('a signed-in user is sent home from the pages for guests', async (app) => {
    const client = app.actingAs((await world(app)).grace)
    for (const [method, path] of [
        ['get', '/register'],
        ['post', '/register'],
        ['get', '/login'],
        ['post', '/login'],
        ['get', '/forgot-password'],
        ['post', '/forgot-password'],
        ['get', '/reset-password/some-token'],
        ['post', '/reset-password'],
    ] as const) {
        ;(await client[method](path)).assertRedirect('/')
    }
})

test('another user may not change a post or a comment: 403 for what they can see, 404 for a draft or a token', async (app) => {
    const w = await world(app)
    const grace = app.actingAs(w.grace)
    const form = { title: 'Mine now', slug: 'mine-now', body: 'Text.', publish: 1 }
    ;(await grace.get('/posts/published/edit')).assertForbidden().assertSee('Only its author can change this post.')
    ;(await grace.put('/posts/published', { form })).assertForbidden()
    ;(await grace.delete('/posts/published')).assertForbidden()
    for (const [method, path] of [
        ['get', '/posts/draft'],
        ['get', '/posts/draft/edit'],
        ['put', '/posts/draft'],
        ['delete', '/posts/draft'],
    ] as const) {
        ;(await grace[method](path, method === 'get' ? {} : { form })).assertNotFound()
    }
    ;(await grace.delete(`/posts/published/comments/${w.comment.id}`)).assertForbidden()
    ;(await grace.delete(`/settings/tokens/${w.token.id}`)).assertNotFound()
    await unchanged(app, w)
    await app.assertDatabaseHas(Post, { id: w.draft.id, publishedAt: null })
})

test('the API reads without a token; its writes refuse none, a wrong one, an altered one and a revoked one (401)', async (app) => {
    const w = await world(app)
    ;(await app.get('/api/posts')).assertOk()
    const [prefix, secret] = w.plain.split('.') as [string, string]
    const altered = `${prefix}.${secret.slice(0, -1)}${secret.endsWith('A') ? 'B' : 'A'}`
    const clients = [app, app.withToken('nonsense'), app.withToken(`${'0'.repeat(12)}.${secret}`), app.withToken(altered)]
    for (const client of clients) {
        for (const [method, path] of apiRoutes) {
            ;(await client[method](path(w), method === 'get' ? {} : { json: {} }))
                .assertUnauthorized()
                .assertJson({ message: 'Unauthenticated.' })
        }
    }
    // The web pages do not take a token, and the API does not take the session cookie.
    ;(await app.withToken(w.plain).get('/settings', { headers: html })).assertRedirect('/login')
    await signIn(app, w.ada.email)
    ;(await app.get('/api/user')).assertUnauthorized()
    ;(await app.withToken(w.plain).get('/api/user')).assertOk()
    await w.token.delete()
    ;(await app.withToken(w.plain).get('/api/user')).assertUnauthorized()
})

test('through the API, an unverified user may not write and another user may not change what is not theirs', async (app) => {
    const w = await world(app)
    const unverified = await app.create(users, { emailVerifiedAt: null })
    const pending = app.withToken((await ApiToken.issue(unverified, 'cli')).plain)
    ;(await pending.get('/api/user')).assertOk()
    for (const [method, path] of apiRoutes.slice(1)) {
        ;(await pending[method](path(w), { json: {} })).assertForbidden().assertJson({ message: 'Your email address is not verified.' })
    }

    const grace = app.withToken((await ApiToken.issue(w.grace, 'cli')).plain)
    const json = { title: 'Mine now', slug: 'mine-now', body: 'Text.', publish: true }
    ;(await grace.put('/api/posts/published', { json })).assertForbidden().assertJson({ message: 'Only its author can change this post.' })
    ;(await grace.delete('/api/posts/published')).assertForbidden()
    ;(await grace.put('/api/posts/draft', { json })).assertNotFound()
    ;(await grace.delete('/api/posts/draft')).assertNotFound()
    ;(await grace.delete(`/api/posts/published/comments/${w.comment.id}`)).assertForbidden()
    await unchanged(app, w)
})
