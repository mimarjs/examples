import { passwords } from 'mimarjs/auth'
import { back, type HttpRequest, view } from 'mimarjs/http'
import { redirectRoute } from 'mimarjs/routing'
import { flash } from 'mimarjs/session'
import { v } from 'mimarjs/validation'
import { head } from 'mimarjs/view'
import { ForgotPassword, ResetPassword } from 'app/http/inputs/auth'
import * as pages from 'app/resources/views/auth.ts'
import * as login from './login.ts'

/** The form that asks for a reset link. */
export function create(_request: HttpRequest) {
    head.merge({ title: 'Forgot your password?' })
    return view(pages.forgotPassword, flash.get<string>('status'))
}

/** Mails the link. The answer is the same whether or not an account has the address. */
export async function send(request: HttpRequest) {
    const form = await request.validate(ForgotPassword)
    await passwords.sendResetLink(form.email, edit)
    return back().with('status', 'If an account has that address, a link to reset its password is on its way.')
}

/** The page the link opens: the new password form, or word that the link no longer works. */
export async function edit(request: HttpRequest<{ token: string }>) {
    const { email } = await request.query({ email: v.string().max(255) })
    const token = request.param('token')
    const valid = email !== null && (await passwords.validate(email, token)) !== null
    head.merge({ title: 'Choose a new password' })
    return view(pages.resetPassword, { token, email: email ?? '', valid })
}

/** Saves the new password, which signs the account out everywhere else, and sends the user to sign in with it. */
export async function update(request: HttpRequest) {
    await passwords.reset(await request.validate(ResetPassword))
    return redirectRoute(login.create).with('status', 'Your password has been changed. Sign in with the new one.')
}
