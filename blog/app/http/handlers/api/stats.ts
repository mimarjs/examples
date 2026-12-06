import { type HttpRequest, json } from 'mimarjs/http'
import { kysely } from 'mimarjs/db/kysely'

/** The tables the report reads, as Kysely sees them. */
interface Database {
    users: { id: number; name: string }
    posts: { id: number; user_id: number; published_at: Temporal.Instant | null }
    comments: { id: number; post_id: number }
}

/**
 * `GET /api/stats/authors`: for each author, their published posts and the comments on them. A report with joins and
 * grouping reads best in Kysely; its query runs on the application's connection like every other.
 */
export async function authors(_request: HttpRequest) {
    const rows = await kysely<Database>()
        .selectFrom('users')
        .leftJoin('posts', (join) => join.onRef('posts.user_id', '=', 'users.id').on('posts.published_at', 'is not', null))
        .leftJoin('comments', 'comments.post_id', 'posts.id')
        .select(({ fn }) => [
            'users.id',
            'users.name',
            fn.count<string | number>('posts.id').distinct().as('posts'),
            fn.count<string | number>('comments.id').as('comments'),
        ])
        .groupBy(['users.id', 'users.name'])
        .orderBy('users.name')
        .execute()
    return json({ data: rows.map((row) => ({ id: row.id, name: row.name, posts: Number(row.posts), comments: Number(row.comments) })) })
}
