import { defineTests } from 'mimarjs/testing'
import { app } from 'app/bootstrap/app'

/**
 * The test application is the real one, with these differences. Each test runs in a transaction on a test database,
 * rolled back when it ends: SQLite in memory by default; PostgreSQL or MySQL when DATABASE_URL names one.
 */
export const test = defineTests(app, {
    refreshDatabase: true,
    env: {
        LOG_CHANNEL: 'null',
        SESSION_DRIVER: 'database',
        // The cheapest hashing, for speed: the factories hash a password for every user.
        HASH_COST: 'low',
    },
})
