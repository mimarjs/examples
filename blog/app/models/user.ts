import { column, hasMany, Model } from 'mimarjs/model'
import { ApiToken } from 'app/models/api-token'
import { Comment } from 'app/models/comment'
import { Post } from 'app/models/post'

/** Someone with an account: an author of posts and comments. */
export class User extends Model('users', {
    id: column.id(),
    name: column.string(),
    email: column.string().hidden(),
    emailVerifiedAt: column.timestamp().nullable().hidden(),
    password: column.password(),
    rememberToken: column.string().nullable().hidden(),
    ...column.timestamps(),
}) {
    override relations() {
        return { posts: hasMany(() => Post), comments: hasMany(() => Comment), apiTokens: hasMany(() => ApiToken) }
    }

    hasVerifiedEmail(): boolean {
        return this.emailVerifiedAt !== null
    }
}

// auth.user() and the policies' users are this model.
declare module 'mimarjs' {
    interface Register {
        user: User
    }
}
