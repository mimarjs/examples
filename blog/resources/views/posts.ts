import type { Loaded, Paginator } from 'mimar/model'
import { route } from 'mimar/routing'
import { csrfField, errors, type Html, html, methodField, old } from 'mimar/view'
import * as authors from 'app/http/handlers/authors'
import * as comments from 'app/http/handlers/comments'
import * as posts from 'app/http/handlers/posts'
import * as tags from 'app/http/handlers/tags'
import type { Post } from 'app/models/post'
import type { User } from 'app/models/user'
import { layout } from './layout.ts'

/** A post in a list: its author and tags loaded, and how many comments it has. */
export type PostCard = Loaded<Post, 'author' | 'tags'> & { commentsCount: number }

function date(instant: Temporal.Instant | null): Html {
    if (instant === null) return html`<span>Draft</span>`
    return html`<time datetime="${instant.toString()}">${instant.toZonedDateTimeISO('UTC').toPlainDate().toString()}</time>`
}

function tagList(post: Loaded<Post, 'tags'>): Html | null {
    if (post.tags.length === 0) return null
    return html`<p class="tags">${post.tags.map((tag) => html`<a href="${route(tags.show, { tag })}">#${tag.name}</a>`)}</p>`
}

function byline(post: Loaded<Post, 'author'>): Html {
    return html`<p class="meta">By <a href="${route(authors.show, { author: post.author })}">${post.author.name}</a> · ${date(post.publishedAt)}</p>`
}

function card(post: PostCard): Html {
    const count = post.commentsCount === 1 ? '1 comment' : `${post.commentsCount} comments`
    return html`<article>
        <h2><a href="${route(posts.show, { post })}">${post.title}</a></h2>
        ${byline(post)}
        <p>${post.excerpt()}</p>
        <p class="meta">${count}</p>
        ${tagList(post)}
    </article>`
}

/** Previous, the page numbers, next: the paginator's own links. */
function pages(paginator: Paginator<unknown>): Html | null {
    if (!paginator.hasPages()) return null
    return html`<nav aria-label="Pages">${paginator.links.map((link) =>
        link.url === null || link.active
            ? html`<span${link.active ? html` aria-current="page"` : null}>${link.label}</span>`
            : html`<a href="${link.url}">${link.label}</a>`,
    )}</nav>`
}

function status(message: string | undefined): Html | null {
    return message === undefined ? null : html`<p class="status" role="status">${message}</p>`
}

export function index(page: { heading: string; posts: Paginator<PostCard>; status?: string | undefined }): Html {
    return layout(html`<h1>${page.heading}</h1>
        ${status(page.status)}
        ${page.posts.isEmpty() ? html`<p>Nothing here yet.</p>` : page.posts.data.map(card)}
        ${pages(page.posts)}`)
}

export function show(post: Loaded<Post, 'author' | 'tags' | 'comments'>, message: string | undefined): Html {
    return layout(html`<article>
            <h1>${post.title}</h1>
            ${byline(post)}
            ${tagList(post)}
            ${post.body.split(/\n{2,}/).map((paragraph) => html`<p>${paragraph}</p>`)}
            <p class="meta"><a href="${route(posts.edit, { post })}">Edit this post</a></p>
        </article>
        ${status(message)}
        <section id="comments">
            <h2>${post.comments.length === 0 ? 'No comments yet' : `Comments (${post.comments.length})`}</h2>
            ${post.comments.map(
                (comment) => html`<article>
                    <p class="meta"><strong>${comment.authorName}</strong> · ${date(comment.createdAt)}</p>
                    <p>${comment.body}</p>
                </article>`,
            )}
            <form method="post" action="${route(comments.store, { post })}" novalidate>
                ${csrfField()}
                <label for="authorName">Your name</label>
                <input ${field('authorName')} value="${old('authorName', '')}" maxlength="80" required>
                ${error('authorName')}
                <label for="body">Comment</label>
                <textarea ${field('body')} rows="4" required>${old('body', '')}</textarea>
                ${error('body')}
                <button>Add comment</button>
            </form>
        </section>`)
}

/** The attributes every field shares: its name, and whether the last submission got it wrong. */
function field(name: string) {
    return {
        id: name,
        name,
        'aria-invalid': errors.has(name) ? 'true' : false,
        'aria-describedby': errors.has(name) ? `${name}-error` : false,
    }
}

function error(name: string): Html | null {
    const message = errors.first(name)
    return message === null ? null : html`<p class="error" id="${name}-error">${message}</p>`
}

/** The form for a new post (`post` null) or an existing one. */
export function form(post: Loaded<Post, 'tags'> | null, writers: readonly User[], message?: string): Html {
    const value = (name: string, current: string) => old(name, current)
    const authorId = Number(old('authorId', post === null ? '' : String(post.userId)))
    const publish = errors.any() ? old('publish', '') !== '' : post === null || post.publishedAt !== null
    return layout(html`<h1>${post === null ? 'New post' : 'Edit post'}</h1>
        ${status(message)}
        <form method="post" action="${post === null ? route(posts.store) : route(posts.update, { post })}" novalidate>
            ${csrfField()}
            ${post === null ? null : methodField('PUT')}
            <label for="title">Title</label>
            <input ${field('title')} value="${value('title', post?.title ?? '')}" maxlength="200" required>
            ${error('title')}
            <label for="slug">Slug, the post's address: /posts/<em>slug</em></label>
            <input ${field('slug')} value="${value('slug', post?.slug ?? '')}" maxlength="200" required>
            ${error('slug')}
            <label for="authorId">Author</label>
            <select ${field('authorId')} required>
                <option value="">Choose an author</option>
                ${writers.map((writer) => html`<option value="${writer.id}"${writer.id === authorId ? html` selected` : null}>${writer.name}</option>`)}
            </select>
            ${error('authorId')}
            <label for="body">Text</label>
            <textarea ${field('body')} rows="12" required>${value('body', post?.body ?? '')}</textarea>
            ${error('body')}
            <label for="tags">Tags, separated by commas</label>
            <input ${field('tags')} value="${value('tags', post?.tags.map((tag) => tag.name).join(', ') ?? '')}" maxlength="300">
            ${error('tags')}
            <label><input type="checkbox" name="publish" value="1"${publish ? html` checked` : null}> Publish</label>
            <button>${post === null ? 'Save' : 'Save changes'}</button>
        </form>
        ${
            post === null
                ? null
                : html`<form method="post" action="${route(posts.destroy, { post })}">
                    ${csrfField()}
                    ${methodField('DELETE')}
                    <button>Delete this post</button>
                </form>`
        }`)
}
