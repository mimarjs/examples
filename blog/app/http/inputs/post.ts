import { can } from 'mimarjs/auth'
import { authenticated, input, v } from 'mimarjs/validation'
import { Post } from 'app/models/post'
import { PostPolicy } from 'app/policies/post-policy'

/**
 * What the post form and `POST /api/posts` send. The author is whoever is signed in, never a field. When a post is edited
 * its own slug is not taken, so the input is made for the post: `savePost(post)`, or `savePost(null)` for a new one. Only
 * the author may send it for an existing post; the handlers call authorize() first, so another user's draft is a 404.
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
        tags: v.string().max(300),
        publish: v.boolean(),
    }).authorize(post === null ? authenticated : () => can(PostPolicy.update, post))
}

export type SavedPost = Awaited<ReturnType<ReturnType<typeof savePost>['validate']>>
