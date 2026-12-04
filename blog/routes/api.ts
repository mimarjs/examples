import { throttle } from 'mimar/http'
import type { Router } from 'mimar/routing'
import * as comments from 'app/http/handlers/api/comments'
import * as posts from 'app/http/handlers/api/posts'
import * as stats from 'app/http/handlers/api/stats'
import * as tags from 'app/http/handlers/api/tags'

/** Mounted under /api, without sessions or CSRF. */
export default (route: Router) => {
    route.get('/posts', posts.index)
    route.post('/posts', posts.store)
    route.get('/posts/{post}', posts.show)
    route.put('/posts/{post}', posts.update)
    route.delete('/posts/{post}', posts.destroy)
    route.get('/posts/{post}/comments', comments.index)
    route.post('/posts/{post}/comments', comments.store).middleware(throttle({ perMinute: 10, by: 'ip' }))
    route.get('/tags', tags.index)
    route.get('/stats/authors', stats.authors)
}
