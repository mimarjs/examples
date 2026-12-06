import { auth, verification } from 'mimarjs/auth'
import { back, type HttpRequest, view } from 'mimarjs/http'
import { redirectRoute } from 'mimarjs/routing'
import { flash } from 'mimarjs/session'
import { head } from 'mimarjs/view'
import * as pages from 'app/resources/views/auth.ts'
import * as posts from '../posts.ts'

/** Where verified() sends a user whose address is not verified yet. */
export function notice(_request: HttpRequest) {
    const user = auth.userOrFail()
    if (user.hasVerifiedEmail()) return redirectRoute(posts.index)
    head.merge({ title: 'Verify your email address' })
    return view(pages.verifyEmail, user.email, flash.get<string>('status'))
}

/** Mails a new link: one a minute at most. */
export async function send(_request: HttpRequest) {
    const user = auth.userOrFail()
    if (user.hasVerifiedEmail()) return redirectRoute(posts.index)
    const sent = await verification.send(user, verify)
    return back().with('status', sent ? 'A new link is on its way.' : 'A link went out less than a minute ago: check your inbox.')
}

/** The page the link opens: it verifies the address, then goes where the user was headed. */
export async function verify(request: HttpRequest<{ id: string; hash: string }>) {
    await verification.verify(request)
    return auth.redirectIntended(posts.index).with('status', 'Your email address is verified.')
}
