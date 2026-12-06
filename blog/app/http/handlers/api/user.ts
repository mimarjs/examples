import { auth } from 'mimarjs/auth'
import { type HttpRequest, json } from 'mimarjs/http'

/** `GET /api/user`: who the token belongs to. The address is shown to its owner only; elsewhere it is hidden. */
export function show(_request: HttpRequest) {
    const user = auth.userOrFail()
    return json({ data: { id: user.id, name: user.name, email: user.email, emailVerifiedAt: user.emailVerifiedAt } })
}
