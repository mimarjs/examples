import { mail } from 'mimarjs/mail'
import { defineJob } from 'mimarjs/queue'
import { url } from 'mimarjs/routing'
import * as posts from 'app/http/handlers/posts'
import { NewCommentMail } from 'app/mail/new-comment'
import { Comment } from 'app/models/comment'

/**
 * Mails a post's author about a new comment, on a worker, so that commenting does not wait for the mail server.
 * Dispatched by the comment handlers with the comment's id; the comment is loaded here, as it is when the job runs.
 */
export const NotifyAuthor = defineJob({
    name: 'comments.notify-author',
    tries: 3,
    backoff: '1 minute',
    async handle({ commentId }: { commentId: number }) {
        const comment = await Comment.query().with('author', 'post.author').find(commentId)
        // Deleted before the worker came to it, or written by the post's own author: nothing to tell.
        if (comment === null || comment.userId === comment.post.userId) return
        const excerpt = comment.body.length <= 200 ? comment.body : `${comment.body.slice(0, 200).trimEnd()}…`
        await mail.to(comment.post.author).send(
            NewCommentMail.with({
                postTitle: comment.post.title,
                postUrl: url.route(posts.show, { post: comment.post }),
                commenter: comment.author.name,
                excerpt,
            }),
        )
    },
})
