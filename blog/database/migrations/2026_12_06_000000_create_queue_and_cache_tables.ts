import { cache } from 'mimar/cache'
import { queue } from 'mimar/queue'
import { defineMigration } from 'mimar/schema'

// The database queue's tables (jobs, failed_jobs, job_batches) and the database cache's (cache, cache_locks).
export default defineMigration(async () => {
    await queue.createTables()
    await cache.createTables()
})
