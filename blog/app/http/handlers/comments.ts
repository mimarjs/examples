import { auth, authorize } from 'mimarjs/auth'
import type { HttpRequest } from 'mimarjs/http'
import { redirectRoute } from 'mimarjs/routing'
import { AddComment } from 'app/http/inputs/comment'
import { NotifyAuthor } from 'app/jobs/notify-author'
import { Post, published } from 'app/models/post'
import { CommentPolicy } from 'app/policies/comment-policy'
import { PostPolicy } from 'app/policies/post-policy'
import * as posts from './posts.ts'

/** Adds the signed-in user's comment under a published post, and has a worker tell the post's author. */
export async function store(request: HttpRequest<{ post: string }>) {
    const post = await Post.query().scope(published).fromRoute(request, 'post')
    const form = await request.validate(AddComment)
    const comment = await post.related('comments').create({ ...form, userId: auth.userOrFail().id })
    await NotifyAuthor.dispatch({ commentId: comment.id })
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
