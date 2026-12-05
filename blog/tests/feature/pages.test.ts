import assert from 'node:assert/strict'
import { comments } from 'app/database/factories/comment'
import { posts } from 'app/database/factories/post'
import { tags } from 'app/database/factories/tag'
import { users } from 'app/database/factories/user'
import { database } from 'app/database/seeders/database'
import { Comment } from 'app/models/comment'
import { Post } from 'app/models/post'
import { Tag } from 'app/models/tag'
import { User } from 'app/models/user'
import { test } from 'app/tests/setup'

const at = (iso: string) => Temporal.Instant.from(iso)

/** Where `text` first appears in the page, failing when it does not. */
function position(page: { text: string }, text: string): number {
    const index = page.text.indexOf(text)
    assert.notEqual(index, -1, `the page contains "${text}"`)
    return index
}

const articles = (page: { text: string }) => page.text.split('<article>').length - 1

test('the home page lists published posts newest first; drafts and scheduled posts stay hidden', async (app) => {
    app.freezeTime(at('2026-06-01T12:00:00Z'))
    const ada = await app.create(users, { name: 'Ada Lovelace' })
    await app.create(posts, { userId: ada.id, title: 'Older post', slug: 'older', publishedAt: at('2026-05-01T09:00:00Z') })
    const newer = await app.create(posts, { userId: ada.id, title: 'Newer post', slug: 'newer', publishedAt: at('2026-05-20T09:00:00Z') })
    await app.create(posts, { userId: ada.id, title: 'A draft', publishedAt: null })
    await app.create(posts, { userId: ada.id, title: 'Scheduled', publishedAt: at('2026-07-01T09:00:00Z') })
    await app.createMany(comments, 2, { postId: newer.id })
    const node = await app.create(tags, { name: 'Node', slug: 'node' })
    await newer.related('tags').attach([node.id])

    const page = (await app.get('/')).assertOk()
    page.assertSee('<title>Latest posts · Blog</title>')
    page.assertSee('<h2><a href="/posts/newer">Newer post</a></h2>')
    page.assertSee(`By <a href="/authors/${ada.id}">Ada Lovelace</a> · <time datetime="2026-05-20T09:00:00Z">2026-05-20</time>`)
    page.assertSee('<p class="meta">2 comments</p>').assertSee('<p class="meta">0 comments</p>')
    page.assertSee('<a href="/tags/node">#Node</a>')
    assert.ok(position(page, 'Newer post') < position(page, 'Older post'))
    page.assertDontSee('A draft').assertDontSee('Scheduled')
})

test('the list pages ten posts at a time', async (app) => {
    await app.createMany(posts, 12, { userId: (await app.create(users)).id })
    const first = (await app.get('/')).assertOk()
    assert.equal(articles(first), 10)
    first.assertSee('href="/?page=2"')
    const second = (await app.get('/', { query: { page: 2 } })).assertOk()
    assert.equal(articles(second), 2)
    second.assertSee('<span aria-current="page">2</span>')
})

test('a post shows its text, tags and comments oldest first, each with its writer', async (app) => {
    app.freezeTime(at('2026-06-01T12:00:00Z'))
    const post = await app.create(posts, {
        title: 'Hello, world',
        slug: 'hello-world',
        body: 'First paragraph.\n\nSecond paragraph.',
        publishedAt: at('2026-05-01T09:00:00Z'),
    })
    const [grace, linus] = [await app.create(users, { name: 'Grace' }), await app.create(users, { name: 'Linus' })]
    await app.create(comments, { postId: post.id, userId: grace.id, body: 'Second!' })
    app.freezeTime(at('2026-06-01T12:00:01Z'))
    await app.create(comments, { postId: post.id, userId: linus.id, body: 'Third.' })

    const page = (await app.get('/posts/hello-world')).assertOk()
    page.assertSee('<title>Hello, world · Blog</title>').assertSee('<h1>Hello, world</h1>')
    page.assertSee('<p>First paragraph.</p>').assertSee('<p>Second paragraph.</p>')
    page.assertSee('<h2>Comments (2)</h2>').assertSee('<strong>Grace</strong>')
    assert.ok(position(page, 'Grace') < position(page, 'Linus'))
    page.assertDontSee('Edit this post').assertDontSee('>Delete</button>')
    ;(await app.get('/posts/no-such-post')).assertNotFound()
})

test('a draft is for its author: anyone else gets the same 404 as for a post that never was', async (app) => {
    const [ada, grace] = [await app.create(users), await app.create(users)]
    const draft = await app.create(posts, { userId: ada.id, title: 'Not yet', publishedAt: null })
    ;(await app.get(`/posts/${draft.slug}`)).assertNotFound().assertSee('<h1>Not found</h1>')
    ;(await app.actingAs(grace).get(`/posts/${draft.slug}`)).assertNotFound().assertSee('<h1>Not found</h1>')
    const own = (await app.actingAs(ada).get(`/posts/${draft.slug}`)).assertOk()
    own.assertSee('<h1>Not yet</h1>').assertSee('<span>Draft</span>').assertSee('Edit this post').assertDontSee('Add comment')
})

test('a signed-in reader comments under a published post; bad input goes back with the errors', async (app) => {
    const post = await app.create(posts, { slug: 'hello' })
    const grace = await app.create(users, { name: 'Grace' })
    const reader = app.actingAs(grace)
    ;(await reader.get('/posts/hello')).assertSee('<label for="body">Comment as Grace</label>')
    const added = await reader.post('/posts/hello/comments', { form: { body: 'Lovely post.' } })
    added.assertRedirect('/posts/hello').assertFlash('status', 'Thank you for your comment.')
    await app.assertDatabaseHas(Comment, { postId: post.id, userId: grace.id, body: 'Lovely post.' })
    ;(await reader.get('/posts/hello'))
        .assertSee('Thank you for your comment.')
        .assertSee('<p>Lovely post.</p>')
        .assertSee('<strong>Grace</strong>')

    const refused = await reader.post('/posts/hello/comments', { form: { body: 'x' }, headers: { accept: 'text/html' } })
    refused.assertRedirect('/posts/hello').assertInvalid({ body: 'at least 2' })
    const page = await reader.get('/posts/hello')
    page.assertSee('<p class="error" id="body-error">The comment field must be at least 2 characters.</p>')
    page.assertSee('required>x</textarea>')
    await app.assertDatabaseCount(Comment, 1)

    const draft = await app.create(posts, { publishedAt: null })
    ;(await reader.post(`/posts/${draft.slug}/comments`, { form: { body: 'Early!' } })).assertNotFound()
})

test('a guest is asked to sign in to comment, and an unverified user to verify first', async (app) => {
    await app.create(posts, { slug: 'hello' })
    ;(await app.get('/posts/hello')).assertSee('<a href="/login">Sign in</a> to comment.').assertDontSee('Add comment')
    const unverified = await app.create(users, { emailVerifiedAt: null })
    ;(await app.actingAs(unverified).get('/posts/hello'))
        .assertSee('<a href="/verify-email">Verify your email address</a> to comment.')
        .assertDontSee('Add comment')
})

test('a comment can be deleted by its writer and by the post’s author, and by no one else', async (app) => {
    const [ada, grace, linus] = [await app.create(users), await app.create(users), await app.create(users)]
    const post = await app.create(posts, { userId: ada.id, slug: 'hello' })
    const [first, second] = await app.createMany(comments, 2, { postId: post.id, userId: grace.id })
    const path = (comment: { id: number }) => `/posts/hello/comments/${comment.id}`
    ;(await app.actingAs(grace).get('/posts/hello')).assertSee(`action="${path(first!)}"`)
    ;(await app.actingAs(linus).get('/posts/hello')).assertDontSee('>Delete</button>')

    ;(await app.actingAs(linus).delete(path(first!))).assertForbidden()
    await app.assertModelExists(first!)
    const deleted = await app.actingAs(grace).delete(path(first!))
    deleted.assertRedirect('/posts/hello').assertFlash('status', 'The comment was deleted.')
    await app.assertModelMissing(first!)
    ;(await app.actingAs(ada).delete(path(second!))).assertRedirect('/posts/hello')
    await app.assertModelMissing(second!)

    // A comment under another post is not found under this one.
    const elsewhere = await app.create(comments, { userId: grace.id })
    ;(await app.actingAs(grace).delete(path(elsewhere))).assertNotFound()
    await app.assertModelExists(elsewhere)
})

test('writing a post publishes it under the writer’s name with its tags; leaving “Publish” unticked saves a draft', async (app) => {
    const ada = await app.create(users, { name: 'Ada' })
    const writer = app.actingAs(ada)
    ;(await writer.get('/posts/create')).assertOk().assertSee('<h1>New post</h1>').assertDontSee('name="authorId"')

    const body = { title: 'Hello', slug: 'hello', body: 'Some text.', tags: 'Node, Databases, node', publish: 1 }
    const stored = await writer.post('/posts', { form: body })
    stored.assertRedirect('/posts/hello').assertFlash('status', 'Published.')
    const post = await Post.query().with('tags').where('slug', 'hello').firstOrFail()
    assert.ok(post.isPublished())
    assert.equal(post.userId, ada.id)
    assert.deepEqual(post.tags.map((tag) => tag.slug).sort(), ['databases', 'node'])
    ;(await app.get('/posts/hello')).assertSee('<a href="/tags/databases">#Databases</a>')

    const { publish: _, ...unticked } = body
    const draft = await writer.post('/posts', { form: { ...unticked, slug: 'later', tags: '' } })
    draft.assertRedirect('/posts/later/edit').assertFlash('status', 'Saved as a draft.')
    await app.assertDatabaseHas(Post, { slug: 'later', publishedAt: null, userId: ada.id })
    ;(await writer.get('/posts/later/edit')).assertOk().assertSee('Saved as a draft.').assertSee('<h1>Edit post</h1>')
    ;(await writer.get('/your-posts')).assertOk().assertSee('<h1>Your posts</h1>').assertSee('/posts/later').assertSee('/posts/hello')
})

test('a post needs a free, well-formed slug; the form keeps what was typed; the author cannot be chosen', async (app) => {
    await app.create(posts, { slug: 'taken' })
    const [ada, grace] = [await app.create(users), await app.create(users)]
    const writer = app.actingAs(ada)
    await writer.get('/posts/create')
    const response = await writer.post('/posts', {
        form: { title: 'Mine', slug: 'taken', body: 'Text', tags: '' },
        headers: { accept: 'text/html' },
    })
    response.assertRedirect('/posts/create').assertInvalid({ slug: 'taken' })
    const page = await writer.get('/posts/create')
    page.assertSee('<p class="error" id="slug-error">The slug has already been taken.</p>')
    page.assertSee('value="Mine"')

    const badSlug = await writer.post('/posts', { form: { title: 'Mine', slug: 'Not A Slug', body: 'Text', tags: '' } })
    badSlug.assertInvalid({ slug: 'lowercase letters' })
    await app.assertDatabaseCount(Post, 1)

    // Fields the input does not declare are dropped: a post cannot be written in someone else's name.
    await writer.post('/posts', { form: { title: 'Mine', slug: 'mine', body: 'Text', userId: grace.id, authorId: grace.id } })
    await app.assertDatabaseHas(Post, { slug: 'mine', userId: ada.id })
})

test('editing a post saves it in place: its own slug is not taken, and its tags follow the field', async (app) => {
    const post = await app.create(posts, { slug: 'hello', title: 'Hello' })
    const author = app.actingAs((await User.find(post.userId))!)
    const [node, old] = [await app.create(tags, { name: 'Node', slug: 'node' }), await app.create(tags, { name: 'Old', slug: 'old' })]
    await post.related('tags').attach([node.id, old.id])
    ;(await author.get('/posts/hello/edit'))
        .assertOk()
        .assertSee('value="Node, Old"')
        .assertSee('<input type="hidden" name="_method" value="PUT">')

    const form = { _method: 'PUT', title: 'Hello again', slug: 'hello', body: 'New text.', tags: 'Node, Testing', publish: 1 }
    ;(await author.post('/posts/hello', { form })).assertRedirect('/posts/hello').assertFlash('status', 'Saved.')
    await app.assertDatabaseHas(Post, { id: post.id, title: 'Hello again', publishedAt: post.publishedAt })
    await app.assertDatabaseHas('posts_tags', { post_id: post.id, tag_id: node.id })
    await app.assertDatabaseMissing('posts_tags', { post_id: post.id, tag_id: old.id })
    await app.assertModelExists(old)
    await app.assertDatabaseHas(Tag, { slug: 'testing', name: 'Testing' })

    const { publish: _, ...unticked } = form
    const unpublished = await author.post('/posts/hello', { form: unticked })
    unpublished.assertRedirect('/posts/hello/edit')
    await app.assertDatabaseHas(Post, { id: post.id, publishedAt: null })
})

test('deleting a post removes its comments and tag links, not its tags', async (app) => {
    const post = await app.create(posts, { slug: 'hello', title: 'Hello' })
    await app.createMany(comments, 2, { postId: post.id })
    const node = await app.create(tags, { slug: 'node' })
    await post.related('tags').attach([node.id])

    const response = await app.actingAs((await User.find(post.userId))!).post('/posts/hello', { form: { _method: 'DELETE' } })
    response.assertRedirect('/').assertFlash('status', 'Deleted “Hello”.')
    await app.assertModelMissing(post)
    await app.assertDatabaseEmpty(Comment)
    await app.assertDatabaseEmpty('posts_tags')
    await app.assertModelExists(node)
})

test('a tag page and an author page list only their published posts', async (app) => {
    const [ada, grace] = [await app.create(users, { name: 'Ada' }), await app.create(users, { name: 'Grace' })]
    const node = await app.create(tags, { name: 'Node', slug: 'node' })
    const tagged = await app.create(posts, { userId: ada.id, title: 'Tagged by Ada' })
    await tagged.related('tags').attach([node.id])
    await app.create(posts, { userId: ada.id, title: 'Untagged by Ada' })
    const draft = await app.create(posts, { userId: grace.id, title: 'Tagged draft by Grace', publishedAt: null })
    await draft.related('tags').attach([node.id])
    await app.create(posts, { userId: grace.id, title: 'By Grace' })

    const byTag = (await app.get('/tags/node')).assertOk()
    byTag.assertSee('<h1>Posts tagged “Node”</h1>').assertSee('Tagged by Ada').assertDontSee('Untagged').assertDontSee('draft')
    const byAuthor = (await app.get(`/authors/${ada.id}`)).assertOk()
    byAuthor.assertSee('<h1>Posts by Ada</h1>').assertSee('Tagged by Ada').assertSee('Untagged by Ada').assertDontSee('By Grace')
    ;(await app.get('/tags/nothing')).assertNotFound()
    ;(await app.get('/authors/999999')).assertNotFound()
})

test('sessions are kept in the database, with the visitor’s address and browser; the API keeps none', async (app) => {
    await app.withHeaders({ 'user-agent': 'TestBrowser/1.0' }).get('/')
    await app.assertDatabaseCount('sessions', 1)
    await app.assertDatabaseHas('sessions', { ip_address: '127.0.0.1', user_agent: 'TestBrowser/1.0', user_id: null })
    await app.get('/api/posts')
    await app.assertDatabaseCount('sessions', 1)
})

test('the seeder writes the demo content the pages show, and Ada can sign in', async (app) => {
    await app.seed(database)
    await app.assertDatabaseCount(User, 5)
    await app.assertDatabaseCount(Tag, 8)
    await app.assertDatabaseCount(Post, 30)
    await app.assertDatabaseCount(Comment, 81)
    await app.assertDatabaseCount('posts_tags', 54)
    const first = (await app.get('/')).assertOk().assertSee('<p class="meta">3 comments</p>')
    assert.equal(articles(first), 10)
    assert.equal(articles(await app.get('/', { query: { page: 3 } })), 7)
    ;(await app.post('/login', { form: { email: 'ada@example.com', password: 'password' } })).assertRedirect('/')
    ;(await app.get('/')).assertSee('<a href="/settings">Ada Lovelace</a>')
})
