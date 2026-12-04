import { defineFactory } from 'mimar/factory'
import { User } from 'app/models/user'

export const users = defineFactory(User, (fake) => ({
    name: fake.name(),
    email: fake.unique.email(),
}))
