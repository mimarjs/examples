import { auth } from 'mimarjs/auth'
import { type HttpRequest, view } from 'mimarjs/http'
import { redirectRoute } from 'mimarjs/routing'
import { flash } from 'mimarjs/session'
import { head } from 'mimarjs/view'
import { NewApiToken } from 'app/http/inputs/api-token'
import { ApiToken } from 'app/models/api-token'
import * as pages from 'app/resources/views/settings.ts'

/** The account and its API tokens. A token just made is shown here once, and never again. */
export async function show(_request: HttpRequest) {
    const user = auth.userOrFail()
    const tokens = await user.related('apiTokens').latest().get()
    head.merge({ title: 'Settings' })
    return view(pages.account, { user, tokens, plain: flash.get<string>('token'), status: flash.get<string>('status') })
}

export async function createToken(request: HttpRequest) {
    const form = await request.validate(NewApiToken)
    const { plain } = await ApiToken.issue(auth.userOrFail(), form.name)
    return redirectRoute(show).with('token', plain)
}

/** Revokes one of the user's tokens. Another user's token is a 404: the lookup goes through the user's own. */
export async function revokeToken(request: HttpRequest<{ token: string }>) {
    const token = await auth.userOrFail().related('apiTokens').fromRoute(request, 'token')
    await token.delete()
    return redirectRoute(show).with('status', `Revoked “${token.name}”.`)
}
