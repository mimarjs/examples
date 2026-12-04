import { defineProvider } from 'mimar'

export const AppServiceProvider = defineProvider({
    name: 'app',

    register(app) {
        app.head().defaults({ titleTemplate: '%s · Blog', og: { siteName: 'Blog' } })
    },
})
