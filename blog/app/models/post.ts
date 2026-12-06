import { belongsTo, belongsToMany, column, hasMany, Model, type Query } from 'mimarjs/model'
import { now } from 'mimarjs'
import { Comment } from 'app/models/comment'
import { Tag } from 'app/models/tag'
import { User } from 'app/models/user'

export class Post extends Model('posts', {
    id: column.id(),
    userId: column.foreignId(),
    title: column.string(),
    slug: column.string(),
    body: column.text(),
    publishedAt: column.timestamp().nullable(),
    ...column.timestamps(),
}) {
    /** Links name posts by their slug: /posts/hello-world. */
    static override routeKey = 'slug'

    override relations() {
        return {
            author: belongsTo(() => User, { foreignKey: 'userId' }),
            comments: hasMany(() => Comment),
            tags: belongsToMany(() => Tag),
        }
    }

    isPublished(): boolean {
        return this.publishedAt !== null && Temporal.Instant.compare(this.publishedAt, now()) <= 0
    }

    excerpt(length = 160): string {
        return this.body.length <= length ? this.body : `${this.body.slice(0, length).trimEnd()}…`
    }
}

/** Posts readers can see: published, and not scheduled for later. Applied with `.scope(published)`. */
export function published(query: Query<typeof Post>): Query<typeof Post> {
    return query.whereNotNull('publishedAt').where('publishedAt', '<=', now())
}

/** Posts with a tag, by the tag's slug: `.scope(taggedWith, 'node')`. */
export function taggedWith(query: Query<typeof Post>, slug: string): Query<typeof Post> {
    return query.whereHas('tags', (tags) => tags.where('slug', slug))
}
