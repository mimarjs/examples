import { defineFactory } from 'mimarjs/factory'
import { Password } from 'mimarjs/hash'
import { User } from 'app/models/user'

/** Users who verified their address, with the password “password”. `users.state({ emailVerifiedAt: null })` has not. */
export const users = defineFactory(User, (fake) => ({
    name: fake.name(),
    email: fake.unique.email().toLowerCase(),
    password: new Password('password'),
    emailVerifiedAt: fake.past(),
}))
