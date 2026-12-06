import { now, resolve } from 'mimarjs'
import { arg, defineCommand, flag } from 'mimarjs/console'
import { GreetingStore } from 'app/services/greeting-store'

export const greet = defineCommand({
    name: 'greet',
    description: 'Greet someone, and keep the greeting.',
    args: { name: arg.string('Who to greet.') },
    flags: { shout: flag.boolean('Greet in capitals.').short('s') },
    run({ args, flags, io }) {
        const greeting = resolve(GreetingStore).add(args.name, now())
        io.line(flags.shout ? greeting.message.toUpperCase() : greeting.message)
    },
})
