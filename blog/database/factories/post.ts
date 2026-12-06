import { defineFactory } from 'mimarjs/factory'
import { Post } from 'app/models/post'

/** Published posts; `posts.state({ publishedAt: null })` makes drafts. The author comes from the user factory unless given. */
export const posts = defineFactory(Post, (fake) => ({
    title: fake.sentence(5),
    slug: fake.unique.slug(),
    body: fake.paragraphs(3),
    publishedAt: fake.past(),
}))
