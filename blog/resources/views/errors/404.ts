import { route } from 'mimarjs/routing'
import { type ErrorPage, html } from 'mimarjs/view'
import * as posts from 'app/http/handlers/posts'
import { layout } from '../layout.ts'

/** A page, a post, a tag or an author that does not exist. */
export default (_error: ErrorPage) =>
    layout(html`<h1>Not found</h1>
        <p>There is nothing at this address. <a href="${route(posts.index)}">See the latest posts</a>.</p>`)
