import { button, defineMail, mailLayout } from 'mimarjs/mail'
import { html } from 'mimarjs/view'

export interface Welcome {
    readonly name: string
    readonly url: string
}

/** Greets a new user. Sent by the OnboardUser workflow as the account is created. */
export const WelcomeMail = defineMail({
    name: 'WelcomeMail',
    subject: 'Welcome to the blog',
    view: (data: Welcome) =>
        mailLayout(
            html`<h1>Welcome, ${data.name}</h1>
<p>Your account is ready. Verify your address with the link we sent you, and you can write posts and comments.</p>
${button(data.url, 'Read the latest posts')}`,
            { preheader: 'Your account is ready.' },
        ),
})
