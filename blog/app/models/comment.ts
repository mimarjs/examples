import { belongsTo, column, Model } from 'mimar/model'
import { Post } from 'app/models/post'

/** A reader's comment. Until readers can sign in, a comment carries the name its writer typed. */
export class Comment extends Model('comments', {
    id: column.id(),
    postId: column.foreignId(),
    authorName: column.string(),
    body: column.text(),
    ...column.timestamps(),
}) {
    override relations() {
        return { post: belongsTo(() => Post) }
    }
}
