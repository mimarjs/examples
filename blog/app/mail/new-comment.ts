import { button, defineMail, mailLayout } from 'mimarjs/mail'
import { html } from 'mimarjs/view'

export interface NewComment {
    readonly postTitle: string
    readonly postUrl: string
    readonly commenter: string
    readonly excerpt: string
}

/** Tells a post's author that someone commented on it. Sent by the NotifyAuthor job. */
export const NewCommentMail = defineMail({
    name: 'NewCommentMail',
    subject: (data: NewComment) => `New comment on “${data.postTitle}”`,
    view: (data: NewComment) =>
        mailLayout(
            html`<h1>A new comment on “${data.postTitle}”</h1>
<p>${data.commenter} wrote:</p>
<blockquote>${data.excerpt}</blockquote>
${button(data.postUrl, 'Read it')}`,
            { preheader: `${data.commenter} commented on your post.` },
        ),
})
