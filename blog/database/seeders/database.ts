import { defineSeeder } from 'mimarjs/factory'
import { comments } from 'app/database/factories/comment'
import { posts } from 'app/database/factories/post'
import { tags } from 'app/database/factories/tag'
import { users } from 'app/database/factories/user'

/**
 * Demo content: 5 authors and 8 tags; 27 published posts with 3 comments and 2 tags each, and 3 drafts. Sign in as
 * ada@example.com, or any author, with the password “password”.
 */
export const database = defineSeeder('database', async () => {
    const authors = [await users.create({ name: 'Ada Lovelace', email: 'ada@example.com' }), ...(await users.count(4).create())]
    const topics = await tags.count(8).create()
    const published = await posts.count(27).recycle(authors).has('comments', comments.count(3).recycle(authors)).create()
    for (const [index, post] of published.entries()) {
        await post.related('tags').attach([topics[index % 8]!.id, topics[(index + 3) % 8]!.id])
    }
    await posts.state({ publishedAt: null }).count(3).recycle(authors).create()
})
