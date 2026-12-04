import type { HttpRequest } from 'mimar/http'
import { redirectRoute } from 'mimar/routing'
import { AddComment } from 'app/http/inputs/comment'
import { Post, published } from 'app/models/post'
import * as posts from './posts.ts'

/** Adds a comment under a published post. */
export async function store(request: HttpRequest<{ post: string }>) {
    const post = await Post.query().scope(published).fromRoute(request, 'post')
    const form = await request.validate(AddComment)
    await post.related('comments').create(form)
    return redirectRoute(posts.show, { post }).with('status', 'Thank you for your comment.')
}
