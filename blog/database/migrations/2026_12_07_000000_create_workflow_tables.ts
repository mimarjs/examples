import { defineMigration } from 'mimarjs/schema'
import { workflow } from 'mimarjs/workflow'

// The workflow store's tables (workflow_runs, workflow_steps, workflow_attributes, workflow_waits, workflow_resumes),
// where the onboarding runs are kept between their advances.
export default defineMigration(async () => {
    await workflow.createTables()
})
