import { now } from 'mimar'
import { db } from 'mimar/db'
import { type HttpRequest, view } from 'mimar/http'
import { redirectRoute } from 'mimar/routing'
import { flash } from 'mimar/session'
import { head } from 'mimar/view'
import { type SavedPost, savePost } from 'app/http/inputs/post'
import { Post, published } from 'app/models/post'
import { tagIds } from 'app/models/tag'
import { User } from 'app/models/user'
import * as pages from 'app/resources/views/posts.ts'

/** The published posts, newest first, ten to a page. */
export async function index(_request: HttpRequest) {
    const posts = await Post.query().scope(published).with('author', 'tags').withCount('comments').latest('publishedAt').paginate(10)
    head.merge({ title: 'Latest posts', description: 'What the authors of this blog wrote lately.' })
    return view(pages.index, { heading: 'Latest posts', posts, status: flash.get<string>('status') })
}

/** One published post, with its comments oldest first. A draft is a 404 here; its author edits it instead. */
export async function show(request: HttpRequest<{ post: string }>) {
    const post = await Post.query()
        .scope(published)
        .with('author', 'tags')
        .with('comments', (comments) => comments.oldest())
        .fromRoute(request, 'post')
    head.merge({ title: post.title, description: post.excerpt() })
    return view(pages.show, post, flash.get<string>('status'))
}

export async function create(_request: HttpRequest) {
    head.merge({ title: 'New post' })
    return view(pages.form, null, await authors())
}

export async function store(request: HttpRequest) {
    // On failure, validate() sends the browser back to the form with the errors and what was typed.
    const post = await save(null, await request.validate(savePost(null)))
    return redirectRoute(post.isPublished() ? show : edit, { post }).with('status', post.isPublished() ? 'Published.' : 'Saved as a draft.')
}

/** The form for any post, draft or published. */
export async function edit(request: HttpRequest<{ post: string }>) {
    const post = await Post.query().with('tags').fromRoute(request, 'post')
    head.merge({ title: `Edit “${post.title}”` })
    return view(pages.form, post, await authors(), flash.get<string>('status'))
}

export async function update(request: HttpRequest<{ post: string }>) {
    const post = await Post.fromRoute(request, 'post')
    await save(post, await request.validate(savePost(post)))
    return redirectRoute(post.isPublished() ? show : edit, { post }).with('status', 'Saved.')
}

export async function destroy(request: HttpRequest<{ post: string }>) {
    const post = await Post.fromRoute(request, 'post')
    await post.delete()
    return redirectRoute(index).with('status', `Deleted “${post.title}”.`)
}

function authors() {
    return User.query().orderBy('name').get()
}

/**
 * Creates or updates a post and its tags in one transaction. Publishing stamps the time once; unticking
 * “Publish” makes the post a draft again.
 */
export function save(post: Post | null, form: SavedPost): Promise<Post> {
    return db.transaction(async () => {
        const values = {
            userId: form.authorId,
            title: form.title,
            slug: form.slug,
            body: form.body,
            publishedAt: form.publish ? (post?.publishedAt ?? now()) : null,
        }
        const saved = post === null ? await Post.create(values) : await post.update(values)
        await saved.related('tags').sync(await tagIds(form.tags ?? ''))
        return saved
    })
}
