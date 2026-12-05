import { authorize } from 'mimar/auth'
import { created, type HttpRequest, json, noContent } from 'mimar/http'
import { route } from 'mimar/routing'
import { v } from 'mimar/validation'
import { save } from 'app/http/handlers/posts'
import { savePost } from 'app/http/inputs/post'
import { Post, published, taggedWith } from 'app/models/post'
import { PostPolicy } from 'app/policies/post-policy'

/** `GET /api/posts?tag=node&author=3&page=2`: published posts, 15 to a page, with their author, tags and comment count. */
export async function index(request: HttpRequest) {
    const filters = await request.query({ tag: v.string().max(40), author: v.number().integer().positive() })
    let query = Post.query().scope(published).with('author', 'tags').withCount('comments').latest('publishedAt')
    if (filters.tag !== null) query = query.scope(taggedWith, filters.tag)
    if (filters.author !== null) query = query.where('userId', filters.author)
    return json(await query.paginate(15, { query: { tag: filters.tag, author: filters.author } }))
}

/** One published post with its author, tags and comments. */
export async function show(request: HttpRequest<{ post: string }>) {
    const post = await Post.query()
        .scope(published)
        .with('author', 'tags')
        .with('comments', (comments) => comments.oldest())
        .fromRoute(request, 'post')
    return json({ data: post })
}

/** Creates a post by the token's user: 201 with the post and its address, or 422 with the errors by field. */
export async function store(request: HttpRequest) {
    const post = await save(null, await request.validate(savePost(null)))
    await post.load('author', 'tags')
    return created({ data: post }, route(show, { post }))
}

/** Replaces the fields of one of the user's posts, drafts too. Another user's draft is a 404, their published post a 403. */
export async function update(request: HttpRequest<{ post: string }>) {
    const post = await Post.fromRoute(request, 'post')
    await authorize(PostPolicy.update, post)
    await save(post, await request.validate(savePost(post)))
    await post.load('author', 'tags')
    return json({ data: post })
}

export async function destroy(request: HttpRequest<{ post: string }>) {
    const post = await Post.fromRoute(request, 'post')
    await authorize(PostPolicy.delete, post)
    await post.delete()
    return noContent()
}
