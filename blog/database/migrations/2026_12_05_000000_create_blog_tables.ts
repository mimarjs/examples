import { defineMigration, schema } from 'mimarjs/schema'
import { session } from 'mimarjs/session'

export default defineMigration(async () => {
    await schema.create('users', (table) => {
        table.id()
        table.string('name')
        table.string('email').unique()
        table.timestamp('email_verified_at').nullable()
        table.string('password')
        table.rememberToken()
        table.timestamps()
    })

    // Bearer tokens for the JSON API: the first characters find the row, the hash of the whole token checks it.
    await schema.create('api_tokens', (table) => {
        table.id()
        table.foreignId('user_id').constrained().cascadeOnDelete()
        table.string('name', 80)
        table.string('prefix', 12).unique()
        table.string('hash', 64)
        table.timestamp('last_used_at').nullable()
        table.timestamps()
    })

    await schema.create('posts', (table) => {
        table.id()
        table.foreignId('user_id').constrained().cascadeOnDelete()
        table.string('title')
        table.string('slug').unique()
        table.text('body')
        table.timestamp('published_at').nullable().index()
        table.timestamps()
    })

    await schema.create('comments', (table) => {
        table.id()
        table.foreignId('post_id').constrained().cascadeOnDelete()
        table.foreignId('user_id').constrained().cascadeOnDelete()
        table.text('body')
        table.timestamps()
    })

    await schema.create('tags', (table) => {
        table.id()
        table.string('name', 40)
        table.string('slug', 40).unique()
        table.timestamps()
    })

    await schema.create('posts_tags', (table) => {
        table.foreignId('post_id').constrained().cascadeOnDelete()
        table.foreignId('tag_id').constrained().cascadeOnDelete()
        table.primary(['post_id', 'tag_id'])
    })

    await session.createTable()
})
