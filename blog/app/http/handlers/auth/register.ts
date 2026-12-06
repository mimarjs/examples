import { auth, verification } from 'mimarjs/auth'
import { type HttpRequest, view } from 'mimarjs/http'
import { redirectRoute } from 'mimarjs/routing'
import { head } from 'mimarjs/view'
import { Register } from 'app/http/inputs/auth'
import { User } from 'app/models/user'
import * as pages from 'app/resources/views/auth.ts'
import * as emailVerification from './email-verification.ts'

export function create(_request: HttpRequest) {
    head.merge({ title: 'Register' })
    return view(pages.registration)
}

/** Creates the account, signs it in, and mails the link that verifies the address. */
export async function store(request: HttpRequest) {
    const form = await request.validate(Register)
    const user = await User.create({ name: form.name, email: form.email, password: form.password })
    await auth.login(user)
    await verification.send(user, emailVerification.verify)
    return redirectRoute(emailVerification.notice)
}
