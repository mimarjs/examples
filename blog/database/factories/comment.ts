import { defineFactory } from 'mimarjs/factory'
import { Comment } from 'app/models/comment'

/** A comment. Its post and its writer come from their factories unless given. */
export const comments = defineFactory(Comment, (fake) => ({
    body: fake.paragraph(),
}))
