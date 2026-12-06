import { anyone, input, v } from 'mimarjs/validation'
import { User } from 'app/models/user'

/** Addresses are kept in lowercase, so Ada@Example.com and ada@example.com are one account. */
const email = () => v.string().required().email().max(255).lowercase()

export const Register = input({
    name: v.string().required().max(80),
    email: email().unique(User, 'email'),
    password: v.password().required().confirmed(),
}).authorize(anyone)

export const SignIn = input({
    email: email(),
    // Any length: a sign-in form checks the password, it does not judge it.
    password: v.password().required().min(1),
    remember: v.boolean(),
}).authorize(anyone)

export const ForgotPassword = input({ email: email() }).authorize(anyone)

export const ResetPassword = input({
    token: v.string().required(),
    email: email(),
    password: v.password().required().confirmed(),
}).authorize(anyone)
