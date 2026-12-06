import { now } from 'mimarjs'
import { auth, authorize, can } from 'mimarjs/auth'
import { db } from 'mimarjs/db'
import { type HttpRequest, view } from 'mimarjs/http'
import { redirectRoute } from 'mimarjs/routing'
import { flash } from 'mimarjs/session'
import { head } from 'mimarjs/view'
import { type SavedPost, savePost } from 'app/http/inputs/post'
import { Post, published } from 'app/models/post'
import { tagIds } from 'app/models/tag'
import { CommentPolicy } from 'app/policies/comment-policy'
import { PostPolicy } from 'app/policies/post-policy'
import * as pages from 'app/resources/views/posts.ts'

/** The published posts, newest first, ten to a page. */
export async function index(_request: HttpRequest) {
    const posts = await Post.query().scope(published).with('author', 'tags').withCount('comments').latest('publishedAt').paginate(10)
    head.merge({ title: 'Latest posts', description: 'What the authors of this blog wrote lately.' })
    return view(pages.index, { heading: 'Latest posts', posts, status: flash.get<string>('status') })
}

/** The signed-in user's posts, drafts and scheduled ones too, the last changed first. */
export async function mine(_request: HttpRequest) {
    const posts = await auth.userOrFail().related('posts').with('author', 'tags').withCount('comments').latest('updatedAt').paginate(10)
    head.merge({ title: 'Your posts' })
    return view(pages.index, { heading: 'Your posts', posts })
}

/** A post with its comments oldest first. A draft is for its author: anyone else gets a 404, as for a post that never was. */
export async function show(request: HttpRequest<{ post: string }>) {
    const post = await Post.query()
        .with('author', 'tags')
        .with('comments', (comments) => comments.oldest().with('author'))
        .fromRoute(request, 'post')
    await authorize(PostPolicy.view, post)
    head.merge({ title: post.title, description: post.excerpt() })
    const deletable = new Set<number>()
    for (const comment of post.comments) if (await can(CommentPolicy.delete, comment, post)) deletable.add(comment.id)
    return view(pages.show, { post, canEdit: await can(PostPolicy.update, post), deletable, status: flash.get<string>('status') })
}

export async function create(_request: HttpRequest) {
    head.merge({ title: 'New post' })
    return view(pages.form, null)
}

export async function store(request: HttpRequest) {
    // On failure, validate() sends the browser back to the form with the errors and what was typed.
    const post = await save(null, await request.validate(savePost(null)))
    return redirectRoute(post.isPublished() ? show : edit, { post }).with('status', post.isPublished() ? 'Published.' : 'Saved as a draft.')
}

/** The form for one of the user's posts, draft or published. */
export async function edit(request: HttpRequest<{ post: string }>) {
    const post = await Post.query().with('tags').fromRoute(request, 'post')
    await authorize(PostPolicy.update, post)
    head.merge({ title: `Edit “${post.title}”` })
    return view(pages.form, post, flash.get<string>('status'))
}

export async function update(request: HttpRequest<{ post: string }>) {
    const post = await Post.fromRoute(request, 'post')
    await authorize(PostPolicy.update, post)
    await save(post, await request.validate(savePost(post)))
    return redirectRoute(post.isPublished() ? show : edit, { post }).with('status', 'Saved.')
}

export async function destroy(request: HttpRequest<{ post: string }>) {
    const post = await Post.fromRoute(request, 'post')
    await authorize(PostPolicy.delete, post)
    await post.delete()
    return redirectRoute(index).with('status', `Deleted “${post.title}”.`)
}

/**
 * Creates a post by the signed-in user, or updates one, with its tags, in one transaction. Publishing stamps the time
 * once; unticking “Publish” makes the post a draft again.
 */
export function save(post: Post | null, form: SavedPost): Promise<Post> {
    return db.transaction(async () => {
        const values = {
            title: form.title,
            slug: form.slug,
            body: form.body,
            publishedAt: form.publish ? (post?.publishedAt ?? now()) : null,
        }
        const saved = post === null ? await Post.create({ ...values, userId: auth.userOrFail().id }) : await post.update(values)
        await saved.related('tags').sync(await tagIds(form.tags ?? ''))
        return saved
    })
}
