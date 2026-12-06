import { type HttpRequest, json } from 'mimarjs/http'
import { Tag } from 'app/models/tag'

/** Every tag, with how many posts carry it. */
export async function index(_request: HttpRequest) {
    return json({ data: await Tag.query().withCount('posts').orderBy('name').get() })
}
