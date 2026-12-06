import { type HttpRequest, view } from 'mimarjs/http'
import { head } from 'mimarjs/view'
import { Post, published, taggedWith } from 'app/models/post'
import { Tag } from 'app/models/tag'
import * as pages from 'app/resources/views/posts.ts'

/** The published posts with a tag. */
export async function show(request: HttpRequest<{ tag: string }>) {
    const tag = await Tag.fromRoute(request, 'tag')
    const posts = await Post.query()
        .scope(published)
        .scope(taggedWith, tag.slug)
        .with('author', 'tags')
        .withCount('comments')
        .latest('publishedAt')
        .paginate(10)
    head.merge({ title: `Posts tagged ${tag.name}` })
    return view(pages.index, { heading: `Posts tagged “${tag.name}”`, posts })
}
