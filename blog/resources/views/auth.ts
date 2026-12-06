import { route } from 'mimarjs/routing'
import { csrfField, type Html, html, old } from 'mimarjs/view'
import * as emailVerification from 'app/http/handlers/auth/email-verification'
import * as login from 'app/http/handlers/auth/login'
import * as passwordReset from 'app/http/handlers/auth/password-reset'
import * as register from 'app/http/handlers/auth/register'
import { error, field, status } from './components.ts'
import { layout } from './layout.ts'

/** A new password and its confirmation. Neither is ever sent back to the form. */
function newPassword(label: string): Html {
    return html`<label for="password">${label}, at least 8 characters</label>
            <input type="password" ${field('password')} autocomplete="new-password" required>
            ${error('password')}
            <label for="passwordConfirmation">The same again</label>
            <input type="password" id="passwordConfirmation" name="passwordConfirmation" autocomplete="new-password" required>`
}

function emailField(value: string): Html {
    return html`<label for="email">Email address</label>
            <input type="email" ${field('email')} value="${old('email', value)}" autocomplete="email" required>
            ${error('email')}`
}

export function registration(): Html {
    return layout(html`<h1>Register</h1>
        <form method="post" action="${route(register.store)}" novalidate>
            ${csrfField()}
            <label for="name">Name</label>
            <input ${field('name')} value="${old('name', '')}" maxlength="80" autocomplete="name" required>
            ${error('name')}
            ${emailField('')}
            ${newPassword('Password')}
            <button>Register</button>
        </form>
        <p>Have an account? <a href="${route(login.create)}">Sign in</a>.</p>`)
}

export function signIn(message?: string): Html {
    return layout(html`<h1>Sign in</h1>
        ${status(message)}
        <form method="post" action="${route(login.store)}" novalidate>
            ${csrfField()}
            ${emailField('')}
            <label for="password">Password</label>
            <input type="password" ${field('password')} autocomplete="current-password" required>
            ${error('password')}
            <label><input type="checkbox" name="remember" value="1"${old('remember', '') === '' ? null : html` checked`}> Remember me</label>
            <button>Sign in</button>
        </form>
        <p><a href="${route(passwordReset.create)}">Forgot your password?</a> · <a href="${route(register.create)}">Register</a></p>`)
}

export function forgotPassword(message?: string): Html {
    return layout(html`<h1>Forgot your password?</h1>
        ${status(message)}
        <p>Give the address you signed up with, and we will mail it a link to choose a new password.</p>
        <form method="post" action="${route(passwordReset.send)}" novalidate>
            ${csrfField()}
            ${emailField('')}
            <button>Send the link</button>
        </form>`)
}

export function resetPassword(page: { token: string; email: string; valid: boolean }): Html {
    if (!page.valid) {
        return layout(html`<h1>This link no longer works</h1>
            <p>A link works once, for an hour. <a href="${route(passwordReset.create)}">Ask for a new one</a>.</p>`)
    }
    return layout(html`<h1>Choose a new password</h1>
        <form method="post" action="${route(passwordReset.update)}" novalidate>
            ${csrfField()}
            <input type="hidden" name="token" value="${page.token}">
            ${emailField(page.email)}
            ${newPassword('New password')}
            <button>Save the new password</button>
        </form>`)
}

export function verifyEmail(email: string, message?: string): Html {
    return layout(html`<h1>Verify your email address</h1>
        ${status(message)}
        <p>Before you write or comment, open the link we mailed to <strong>${email}</strong>. No mail? Check your spam folder, or ask for another.</p>
        <form method="post" action="${route(emailVerification.send)}">
            ${csrfField()}
            <button>Send another link</button>
        </form>`)
}
