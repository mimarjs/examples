import { defineFactory } from 'mimar/factory'
import { Comment } from 'app/models/comment'

export const comments = defineFactory(Comment, (fake) => ({
    authorName: fake.firstName(),
    body: fake.paragraph(),
}))
