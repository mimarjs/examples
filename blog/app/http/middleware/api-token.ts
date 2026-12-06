import { authVia } from 'mimarjs/auth'
import { ApiToken } from 'app/models/api-token'

/** Signs in the user whose API token the request carries (`Authorization: Bearer …`), for that request alone. */
export const apiToken = authVia(async function apiToken(request) {
    const token = request.bearerToken()
    return token === null ? null : ApiToken.findUserByPlainToken(token)
})
