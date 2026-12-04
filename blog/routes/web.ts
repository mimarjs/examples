import { throttle } from 'mimar/http'
import type { Router } from 'mimar/routing'
import * as authors from 'app/http/handlers/authors'
import * as comments from 'app/http/handlers/comments'
import * as posts from 'app/http/handlers/posts'
import * as tags from 'app/http/handlers/tags'

export default (route: Router) => {
    route.get('/', posts.index)
    route.get('/posts/create', posts.create)
    route.post('/posts', posts.store)
    route.get('/posts/{post}', posts.show)
    route.get('/posts/{post}/edit', posts.edit)
    route.put('/posts/{post}', posts.update)
    route.delete('/posts/{post}', posts.destroy)
    route.post('/posts/{post}/comments', comments.store).middleware(throttle({ perMinute: 10, by: 'ip' }))
    route.get('/tags/{tag}', tags.show)
    route.get('/authors/{author}', authors.show)
}
