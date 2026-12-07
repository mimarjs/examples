import { mail } from 'mimarjs/mail'
import { url } from 'mimarjs/routing'
import { defineToken, defineWorkflow } from 'mimarjs/workflow'
import * as posts from 'app/http/handlers/posts'
import { FirstPostMail } from 'app/mail/first-post'
import { WelcomeMail } from 'app/mail/welcome'
import { Post } from 'app/models/post'
import { User } from 'app/models/user'

/** Resumed when a user verifies their address (app/http/handlers/auth/email-verification.ts): emailVerified(user.id). */
export const emailVerified = defineToken<true>('users.email-verified')

/**
 * A new user's first days, started at registration (app/http/handlers/auth/register.ts): a welcome mail at once; then,
 * once the address is verified, a mail three days later that helps them write a first post, unless they have published
 * one by then. A user who does not verify within a week gets nothing more.
 *
 * The function runs from the top on every advance, and each step that has run gives back its saved result, so the
 * queries and the mail are in steps. While the run waits for the link or sleeps, no worker holds it.
 */
export const OnboardUser = defineWorkflow('users.onboard', async (run, input: { userId: number }) => {
    await run.step('send the welcome mail', async () => {
        const user = await User.find(input.userId)
        if (user !== null) await mail.to(user).send(WelcomeMail.with({ name: user.name, url: url.route(posts.index) }))
    })

    const verified = await run.waitFor(emailVerified(input.userId), { timeout: '7 days' })
    if (verified === null) return { verified: false, tips: false }

    await run.sleep('3 days')
    const published = await run.step('count the published posts', () =>
        Post.query().where('userId', input.userId).whereNotNull('publishedAt').count(),
    )
    if (published > 0) return { verified: true, tips: false }

    await run.step('send the first-post tips', async () => {
        const user = await User.find(input.userId)
        if (user !== null) await mail.to(user).send(FirstPostMail.with({ name: user.name, url: url.route(posts.create) }))
    })
    return { verified: true, tips: true }
})
