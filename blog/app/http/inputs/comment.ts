import { anyone, input, v } from 'mimar/validation'

/** A comment under a post. Until readers can sign in, a comment carries the name its writer types. */
export const AddComment = input({
    authorName: v.string().required().max(80).label('name'),
    body: v.string().required().min(2).max(2000).label('comment'),
}).authorize(anyone)
