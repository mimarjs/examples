import { authenticated, input, v } from 'mimarjs/validation'

/** A comment under a post, by the signed-in user. */
export const AddComment = input({
    body: v.string().required().min(2).max(2000).label('comment'),
}).authorize(authenticated)
