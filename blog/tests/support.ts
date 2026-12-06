import assert from 'node:assert/strict'
import { type MailFake, ResetPasswordMail, VerifyEmailMail } from 'mimarjs/mail'
import type { TestApplication } from 'mimarjs/testing'

/** A URL's path and query, to request it from the test client. */
function local(url: string): string {
    const parsed = new URL(url)
    return `${parsed.pathname}${parsed.search}`
}

/** The link in the last verification mail. */
export function verificationLink(sent: MailFake): string {
    const message = sent.sent(VerifyEmailMail).at(-1)
    assert.ok(message !== undefined, 'a verification mail was sent')
    return local(message.data.url)
}

/** The link in the last password reset mail. */
export function resetLink(sent: MailFake): string {
    const message = sent.sent(ResetPasswordMail).at(-1)
    assert.ok(message !== undefined, 'a password reset mail was sent')
    return local(message.data.url)
}

/** Signs in through the form, as a browser does. The factories give every user the password “password”. */
export async function signIn(client: TestApplication, email: string, password = 'password'): Promise<void> {
    ;(await client.post('/login', { form: { email, password } })).assertRedirect()
    await client.assertAuthenticated()
}
