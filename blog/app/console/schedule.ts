import { defineSchedule } from 'mimarjs/schedule'
import { pruneDrafts } from 'app/console/commands/prune-drafts'

// `npx mimar schedule:run` every minute from cron runs these; `npx mimar schedule:list` shows when.
export const schedule = defineSchedule((schedule) => {
    schedule.command(pruneDrafts).dailyAt('03:00').withoutOverlapping()
})
