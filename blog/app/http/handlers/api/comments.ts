import { auth, authorize } from 'mimarjs/auth'
import { created, type HttpRequest, json, noContent } from 'mimarjs/http'
import { AddComment } from 'app/http/inputs/comment'
import { NotifyAuthor } from 'app/jobs/notify-author'
import { Post, published } from 'app/models/post'
import { CommentPolicy } from 'app/policies/comment-policy'

/** A published post's comments, oldest first, 20 to a page, each with its writer. */
export async function index(request: HttpRequest<{ post: string }>) {
    const post = await Post.query().scope(published).fromRoute(request, 'post')
    return json(await post.related('comments').with('author').oldest().paginate(20))
}

export async function store(request: HttpRequest<{ post: string }>) {
    const post = await Post.query().scope(published).fromRoute(request, 'post')
    const form = await request.validate(AddComment)
    const comment = await post.related('comments').create({ ...form, userId: auth.userOrFail().id })
    await NotifyAuthor.dispatch({ commentId: comment.id })
    await comment.load('author')
    return created({ data: comment })
}

/** Deletes a comment: its writer may, and so may the post's author. */
export async function destroy(request: HttpRequest<{ post: string; comment: string }>) {
    const post = await Post.query().scope(published).fromRoute(request, 'post')
    const comment = await post.related('comments').fromRoute(request, 'comment')
    await authorize(CommentPolicy.delete, comment, post)
    await comment.delete()
    return noContent()
}
