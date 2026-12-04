import { anyone, input, v } from 'mimar/validation'
import { Post } from 'app/models/post'
import { User } from 'app/models/user'

/**
 * What the post form and `POST /api/posts` send. When a post is edited its own slug is not taken, so the input is made
 * for the post: `savePost(post)`, or `savePost(null)` for a new one. Anyone may write until authentication arrives.
 */
export function savePost(post: Post | null) {
    return input({
        title: v.string().required().max(200),
        slug: v
            .string()
            .required()
            .max(200)
            .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
            .message({ regex: 'The slug may hold lowercase letters, digits and single dashes.' })
            .unique(Post, 'slug', post === null ? {} : { ignore: post }),
        body: v.string().required().max(20_000),
        authorId: v.number().required().integer().exists(User).label('author'),
        tags: v.string().max(300),
        publish: v.boolean(),
    }).authorize(anyone)
}

export type SavedPost = Awaited<ReturnType<ReturnType<typeof savePost>['validate']>>
