import { defineSchedule } from 'mimarjs/schedule'
import { workflowPrune, workflowRecover } from 'mimarjs/workflow'
import { pruneDrafts } from 'app/console/commands/prune-drafts'

// `npx mimar schedule:run` every minute from cron runs these; `npx mimar schedule:list` shows when.
export const schedule = defineSchedule((schedule) => {
    schedule.command(pruneDrafts).dailyAt('03:00').withoutOverlapping()
    // Queues an advance of each workflow run a worker left behind, and deletes the runs that ended a week ago.
    schedule.command(workflowRecover).everyFiveMinutes()
    schedule.command(workflowPrune, { args: ['--hours=168'] }).dailyAt('03:30')
})
