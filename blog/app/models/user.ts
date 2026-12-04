import { column, hasMany, Model } from 'mimar/model'
import { Post } from 'app/models/post'

/** An author. Signing in arrives with authentication; until then authors are picked from a list. */
export class User extends Model('users', {
    id: column.id(),
    name: column.string(),
    email: column.string(),
    ...column.timestamps(),
}) {
    override relations() {
        return { posts: hasMany(() => Post) }
    }
}
