import { allowGuests, definePolicy, deny, denyAsNotFound } from 'mimarjs/auth'
import type { Post } from 'app/models/post'
import type { User } from 'app/models/user'

/** Another user's draft does not exist as far as they can tell: 404. Another user's published post: 403. */
function author(user: User, post: Post) {
    if (user.id === post.userId) return true
    return post.isPublished() ? deny('Only its author can change this post.') : denyAsNotFound()
}

export const PostPolicy = definePolicy({
    /** A published post is for everyone; a draft for its author alone. */
    view: allowGuests((user, post: Post) => post.isPublished() || user?.id === post.userId || denyAsNotFound()),
    /** Writing needs a verified address. */
    create: (user: User) => user.hasVerifiedEmail() || deny('Verify your email address before you write a post.'),
    update: author,
    delete: author,
})
