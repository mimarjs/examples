import { route } from 'mimar/routing'
import { type Html, head, html } from 'mimar/view'
import * as posts from 'app/http/handlers/posts'

/** The page around every view: the head tags set by the handler, a header, and the body. */
export function layout(body: Html): Html {
    return html`<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        ${head()}
        <style>
            body { font: 17px/1.6 Georgia, serif; margin: 0; color: #222; background: #fffdf8; }
            header, main { max-width: 42rem; margin: 0 auto; padding: 0 1rem; }
            header { display: flex; justify-content: space-between; align-items: baseline; padding-top: 1.5rem; font-family: system-ui, sans-serif; }
            header a { color: inherit; text-decoration: none; font-weight: 700; }
            article { border-bottom: 1px solid #e5e0d5; padding: 1.25rem 0; }
            .meta, .tags, nav[aria-label="Pages"] { font: 14px system-ui, sans-serif; color: #666; }
            .tags a { margin-right: 0.5rem; }
            .status { background: #e6f4ea; padding: 0.75rem 1rem; border-radius: 0.5rem; font-family: system-ui, sans-serif; }
            label { display: block; font: 600 15px system-ui, sans-serif; margin-top: 1rem; }
            input, textarea, select { width: 100%; box-sizing: border-box; font: inherit; padding: 0.5rem; }
            input[type="checkbox"] { width: auto; }
            [aria-invalid="true"] { border-color: #b3261e; }
            .error { color: #b3261e; margin: 0.25rem 0 0; font: 14px system-ui, sans-serif; }
            button { margin-top: 1rem; font: inherit; padding: 0.5rem 1.25rem; }
            nav[aria-label="Pages"] a, nav[aria-label="Pages"] span { margin-right: 0.5rem; }
        </style>
    </head>
    <body>
        <header>
            <a href="${route(posts.index)}">The blog</a>
            <a href="${route(posts.create)}">Write a post</a>
        </header>
        <main>${body}</main>
    </body>
</html>`
}
