import { definePolicy, deny } from 'mimarjs/auth'
import type { Comment } from 'app/models/comment'
import type { Post } from 'app/models/post'
import type { User } from 'app/models/user'

export const CommentPolicy = definePolicy({
    /** Commenting needs a verified address. */
    create: (user: User) => user.hasVerifiedEmail() || deny('Verify your email address before you comment.'),
    /** The comment's writer may delete it, and so may the author of the post it is under. */
    delete: (user: User, comment: Comment, post: Post) =>
        user.id === comment.userId || user.id === post.userId || deny('Only its writer or the post’s author can delete this comment.'),
})
