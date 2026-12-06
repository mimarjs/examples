import { belongsToMany, column, Model } from 'mimarjs/model'
import { slug } from 'mimarjs/str'
import { Post } from 'app/models/post'

export class Tag extends Model('tags', {
    id: column.id(),
    name: column.string(),
    slug: column.string(),
    ...column.timestamps(),
}) {
    static override routeKey = 'slug'

    override relations() {
        return { posts: belongsToMany(() => Post) }
    }
}

/** The tags named in a comma-separated list, made when missing: `'Node, databases'`. Returns their ids. */
export async function tagIds(list: string): Promise<number[]> {
    const names = [
        ...new Set(
            list
                .split(',')
                .map((name) => name.trim())
                .filter((name) => name !== ''),
        ),
    ]
    const ids: number[] = []
    for (const name of names) {
        const [tag] = await Tag.firstOrCreate({ slug: slug(name) }, { name })
        ids.push(tag.id)
    }
    return ids
}
