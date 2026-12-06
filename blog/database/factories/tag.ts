import { defineFactory } from 'mimarjs/factory'
import { Tag } from 'app/models/tag'

export const tags = defineFactory(Tag, (fake) => {
    const name = fake.unique.word()
    return { name, slug: name }
})
