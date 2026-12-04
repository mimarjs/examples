import { created, type HttpRequest, json } from 'mimar/http'
import { AddComment } from 'app/http/inputs/comment'
import { Post, published } from 'app/models/post'

/** A published post's comments, oldest first, 20 to a page. */
export async function index(request: HttpRequest<{ post: string }>) {
    const post = await Post.query().scope(published).fromRoute(request, 'post')
    return json(await post.related('comments').oldest().paginate(20))
}

export async function store(request: HttpRequest<{ post: string }>) {
    const post = await Post.query().scope(published).fromRoute(request, 'post')
    const comment = await post.related('comments').create(await request.validate(AddComment))
    return created({ data: comment })
}
