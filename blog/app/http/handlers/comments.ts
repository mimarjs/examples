import { auth, authorize } from 'mimar/auth'
import type { HttpRequest } from 'mimar/http'
import { redirectRoute } from 'mimar/routing'
import { AddComment } from 'app/http/inputs/comment'
import { Post, published } from 'app/models/post'
import { CommentPolicy } from 'app/policies/comment-policy'
import { PostPolicy } from 'app/policies/post-policy'
import * as posts from './posts.ts'

/** Adds the signed-in user's comment under a published post. */
export async function store(request: HttpRequest<{ post: string }>) {
    const post = await Post.query().scope(published).fromRoute(request, 'post')
    const form = await request.validate(AddComment)
    await post.related('comments').create({ ...form, userId: auth.userOrFail().id })
    return redirectRoute(posts.show, { post }).with('status', 'Thank you for your comment.')
}

/** Deletes a comment: its writer may, and so may the post's author. A comment under another post is a 404. */
export async function destroy(request: HttpRequest<{ post: string; comment: string }>) {
    const post = await Post.fromRoute(request, 'post')
    await authorize(PostPolicy.view, post)
    const comment = await post.related('comments').fromRoute(request, 'comment')
    await authorize(CommentPolicy.delete, comment, post)
    await comment.delete()
    return redirectRoute(posts.show, { post }).with('status', 'The comment was deleted.')
}
