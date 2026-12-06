import { now } from 'mimarjs'
import { defineCommand, flag } from 'mimarjs/console'
import { Post } from 'app/models/post'

/** Deletes drafts nobody has touched for a while. Scheduled daily in app/console/schedule.ts. */
export const pruneDrafts = defineCommand({
    name: 'drafts:prune',
    description: 'Delete drafts not changed for a number of days.',
    flags: { days: flag.number('Delete the drafts not changed for this many days.').default(90) },
    async run({ flags, io }) {
        const before = now().subtract({ hours: flags.days * 24 })
        const drafts = await Post.query().whereNull('publishedAt').where('updatedAt', '<', before).get()
        // One at a time, so that each delete runs the model's hooks and events, as a delete from the page does.
        for (const draft of drafts) await draft.delete()
        io.line(`Deleted ${drafts.length} draft${drafts.length === 1 ? '' : 's'} not changed for ${flags.days} days.`)
    },
})
