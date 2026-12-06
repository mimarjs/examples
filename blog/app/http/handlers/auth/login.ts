import { auth } from 'mimarjs/auth'
import { type HttpRequest, rateLimit, view } from 'mimarjs/http'
import { redirectRoute } from 'mimarjs/routing'
import { flash } from 'mimarjs/session'
import { ValidationError } from 'mimarjs/validation'
import { head } from 'mimarjs/view'
import { SignIn } from 'app/http/inputs/auth'
import * as pages from 'app/resources/views/auth.ts'
import * as posts from '../posts.ts'

export function create(_request: HttpRequest) {
    head.merge({ title: 'Sign in' })
    return view(pages.signIn, flash.get<string>('status'))
}

/**
 * Signs in with an address and password. Five wrong tries a minute for one address from one IP, then a wait; a right
 * one clears the count. Back to the page the guest was sent here from, else the home page.
 */
export async function store(request: HttpRequest) {
    const form = await request.validate(SignIn)
    const key = `login:${form.email}|${request.ip}`
    const attempt = await rateLimit.hit(key, { perMinute: 5 })
    if (!attempt.allowed) {
        throw ValidationError.withMessages({ email: `Too many sign-in attempts. Try again in ${attempt.retryAfter} seconds.` })
    }
    await auth.attempt({ email: form.email, password: form.password }, { remember: form.remember === true })
    await rateLimit.clear(key)
    return auth.redirectIntended(posts.index)
}

export async function destroy(_request: HttpRequest) {
    await auth.logout()
    return redirectRoute(posts.index)
}
