import { authenticated, input, v } from 'mimarjs/validation'

/** A new API token: its name says where it is used. */
export const NewApiToken = input({
    name: v.string().required().max(80).label('token name'),
}).authorize(authenticated)
