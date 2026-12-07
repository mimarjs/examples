import { button, defineMail, mailLayout } from 'mimarjs/mail'
import { html } from 'mimarjs/view'

export interface FirstPost {
    readonly name: string
    readonly url: string
}

/** Helps a user who has published nothing yet write a first post. Sent by the OnboardUser workflow. */
export const FirstPostMail = defineMail({
    name: 'FirstPostMail',
    subject: 'Write your first post',
    view: (data: FirstPost) =>
        mailLayout(
            html`<h1>Ready to write, ${data.name}?</h1>
<p>A first post needs no more than a title and a few lines. Save it as a draft, and publish it when it reads well.</p>
${button(data.url, 'Write a post')}`,
            { preheader: 'A first post needs no more than a title and a few lines.' },
        ),
})
