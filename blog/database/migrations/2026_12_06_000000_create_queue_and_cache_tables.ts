import { cache } from 'mimarjs/cache'
import { queue } from 'mimarjs/queue'
import { defineMigration } from 'mimarjs/schema'

// The database queue's tables (jobs, failed_jobs, job_batches) and the database cache's (cache, cache_locks).
export default defineMigration(async () => {
    await queue.createTables()
    await cache.createTables()
})
