import { authenticate, verified } from 'mimarjs/auth'
import { throttle } from 'mimarjs/http'
import type { Router } from 'mimarjs/routing'
import * as comments from 'app/http/handlers/api/comments'
import * as posts from 'app/http/handlers/api/posts'
import * as stats from 'app/http/handlers/api/stats'
import * as tags from 'app/http/handlers/api/tags'
import * as user from 'app/http/handlers/api/user'
import { apiToken } from 'app/http/middleware/api-token'

/** Mounted under /api, without sessions or CSRF. Reading is open; writing takes a token (Authorization: Bearer …). */
export default (route: Router) => {
    route.get('/posts', posts.index)
    route.get('/posts/{post}', posts.show)
    route.get('/posts/{post}/comments', comments.index)
    route.get('/tags', tags.index)
    route.get('/stats/authors', stats.authors)

    route.group({ middleware: [apiToken, authenticate()] }, (group) => {
        group.get('/user', user.show)
    })

    route.group({ middleware: [apiToken, authenticate(), verified()] }, (group) => {
        group.post('/posts', posts.store)
        group.put('/posts/{post}', posts.update)
        group.delete('/posts/{post}', posts.destroy)
        group.post('/posts/{post}/comments', comments.store).middleware(throttle({ perMinute: 10 }))
        group.delete('/posts/{post}/comments/{comment}', comments.destroy)
    })
}
