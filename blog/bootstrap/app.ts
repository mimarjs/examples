import { Application } from 'mimarjs'
import * as emailVerification from 'app/http/handlers/auth/email-verification'
import * as login from 'app/http/handlers/auth/login'
import * as posts from 'app/http/handlers/posts'
import { User } from 'app/models/user'
import { AppServiceProvider } from 'app/providers/app-service-provider'
import api from 'app/routes/api'
import web from 'app/routes/web'

export const app = Application.configure({ basePath: `${import.meta.dirname}/..` })
    .withRouting((routing) => {
        routing.web(web).api(api).health('/up')
    })
    .withAuth((auth) => {
        // Users sign in with a session in the browser; the API takes tokens (app/http/middleware/api-token.ts).
        auth.session(User)
        auth.pages({ login: login.create, home: posts.index, verificationNotice: emailVerification.notice })
    })
    .withProviders([AppServiceProvider])
    .create()
