import { authenticate, guest, verified } from 'mimarjs/auth'
import { throttle } from 'mimarjs/http'
import type { Router } from 'mimarjs/routing'
import * as emailVerification from 'app/http/handlers/auth/email-verification'
import * as login from 'app/http/handlers/auth/login'
import * as passwordReset from 'app/http/handlers/auth/password-reset'
import * as register from 'app/http/handlers/auth/register'
import * as authors from 'app/http/handlers/authors'
import * as comments from 'app/http/handlers/comments'
import * as posts from 'app/http/handlers/posts'
import * as settings from 'app/http/handlers/settings'
import * as tags from 'app/http/handlers/tags'

export default (route: Router) => {
    route.get('/', posts.index)
    route.get('/tags/{tag}', tags.show)
    route.get('/authors/{author}', authors.show)

    // Signing up and in: for guests; a signed-in user is sent home.
    route.group({ middleware: [guest()] }, (group) => {
        group.get('/register', register.create)
        group.post('/register', register.store)
        group.get('/login', login.create)
        group.post('/login', login.store)
        group.get('/forgot-password', passwordReset.create)
        group.post('/forgot-password', passwordReset.send)
        group.get('/reset-password/{token}', passwordReset.edit)
        group.post('/reset-password', passwordReset.update)
    })

    route.group({ middleware: [authenticate()] }, (group) => {
        group.post('/logout', login.destroy)
        group.get('/verify-email', emailVerification.notice)
        group.post('/email/verification-notification', emailVerification.send).middleware(throttle({ perMinute: 6 }))
        group.get('/verify-email/{id}/{hash}', emailVerification.verify).middleware(throttle({ perMinute: 6 }))
        group.get('/settings', settings.show)
        group.post('/settings/tokens', settings.createToken)
        group.delete('/settings/tokens/{token}', settings.revokeToken)
    })

    // Writing needs a verified address; the policies decide whose posts and comments.
    route.group({ middleware: [authenticate(), verified()] }, (group) => {
        group.get('/your-posts', posts.mine)
        group.get('/posts/create', posts.create)
        group.post('/posts', posts.store)
        group.get('/posts/{post}/edit', posts.edit)
        group.put('/posts/{post}', posts.update)
        group.delete('/posts/{post}', posts.destroy)
        group.post('/posts/{post}/comments', comments.store).middleware(throttle({ perMinute: 10 }))
        group.delete('/posts/{post}/comments/{comment}', comments.destroy)
    })

    route.get('/posts/{post}', posts.show)
}
