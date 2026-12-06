import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { now } from 'mimarjs'
import { belongsTo, column, Model } from 'mimarjs/model'
import { User } from 'app/models/user'

function digest(text: string): string {
    return createHash('sha256').update(text).digest('hex')
}

/**
 * A bearer token for the JSON API, as `prefix.secret`. Only the SHA-256 of the whole token is stored; the prefix finds
 * the row without searching by the secret, and the hashes are compared in constant time.
 */
export class ApiToken extends Model('api_tokens', {
    id: column.id(),
    userId: column.foreignId(),
    name: column.string(),
    prefix: column.string(),
    hash: column.string().hidden(),
    lastUsedAt: column.timestamp().nullable(),
    ...column.timestamps(),
}) {
    override relations() {
        return { user: belongsTo(() => User, { foreignKey: 'userId' }) }
    }

    /** A new token for `user`: the row, and the token itself, which is shown once and never stored. */
    static async issue(user: User, name: string): Promise<{ token: ApiToken; plain: string }> {
        const prefix = randomBytes(6).toString('hex')
        const plain = `${prefix}.${randomBytes(32).toString('base64url')}`
        const token = await ApiToken.create({ userId: user.id, name, prefix, hash: digest(plain) })
        return { token, plain }
    }

    /** The user a token belongs to, or null for an unknown or altered one. Records when the token was used. */
    static async findUserByPlainToken(plain: string): Promise<User | null> {
        const prefix = plain.split('.')[0] ?? ''
        if (!/^[0-9a-f]{12}$/.test(prefix)) return null
        const token = await ApiToken.query().with('user').where('prefix', prefix).first()
        if (token === null) return null
        const given = Buffer.from(digest(plain))
        if (!timingSafeEqual(Buffer.from(token.hash), given)) return null
        await token.update({ lastUsedAt: now() })
        return token.user
    }
}
