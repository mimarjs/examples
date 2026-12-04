import { type HttpRequest, view } from 'mimar/http'
import { head } from 'mimar/view'
import { published } from 'app/models/post'
import { User } from 'app/models/user'
import * as pages from 'app/resources/views/posts.ts'

/** The published posts of one author. */
export async function show(request: HttpRequest<{ author: string }>) {
    const author = await User.fromRoute(request, 'author')
    const posts = await author
        .related('posts')
        .scope(published)
        .with('author', 'tags')
        .withCount('comments')
        .latest('publishedAt')
        .paginate(10)
    head.merge({ title: `Posts by ${author.name}` })
    return view(pages.index, { heading: `Posts by ${author.name}`, posts })
}
