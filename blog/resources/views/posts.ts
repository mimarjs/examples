import { auth } from 'mimarjs/auth'
import type { Loaded, Paginator } from 'mimarjs/model'
import { route } from 'mimarjs/routing'
import { csrfField, errors, type Html, html, methodField, old } from 'mimarjs/view'
import * as emailVerification from 'app/http/handlers/auth/email-verification'
import * as login from 'app/http/handlers/auth/login'
import * as authors from 'app/http/handlers/authors'
import * as comments from 'app/http/handlers/comments'
import * as posts from 'app/http/handlers/posts'
import * as tags from 'app/http/handlers/tags'
import type { Post } from 'app/models/post'
import { date, error, field, status } from './components.ts'
import { layout } from './layout.ts'

/** A post in a list: its author and tags loaded, and how many comments it has. */
export type PostCard = Loaded<Post, 'author' | 'tags'> & { commentsCount: number }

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

export function index(page: { heading: string; posts: Paginator<PostCard>; status?: string | undefined }): Html {
    return layout(html`<h1>${page.heading}</h1>
        ${status(page.status)}
        ${page.posts.isEmpty() ? html`<p>Nothing here yet.</p>` : page.posts.data.map(card)}
        ${pages(page.posts)}`)
}

/** What the post page shows: the post, whether the user may edit it, and which comments they may delete. */
export interface PostPage {
    readonly post: Loaded<Post, 'author' | 'tags' | 'comments.author'>
    readonly canEdit: boolean
    readonly deletable: ReadonlySet<number>
    readonly status?: string | undefined
}

export function show({ post, canEdit, deletable, status: message }: PostPage): Html {
    return layout(html`<article>
            <h1>${post.title}</h1>
            ${byline(post)}
            ${tagList(post)}
            ${post.body.split(/\n{2,}/).map((paragraph) => html`<p>${paragraph}</p>`)}
            ${canEdit ? html`<p class="meta"><a href="${route(posts.edit, { post })}">Edit this post</a></p>` : null}
        </article>
        ${status(message)}
        <section id="comments">
            <h2>${post.comments.length === 0 ? 'No comments yet' : `Comments (${post.comments.length})`}</h2>
            ${post.comments.map(
                (comment) => html`<article>
                    <p class="meta"><strong>${comment.author.name}</strong> · ${date(comment.createdAt)}${
                        deletable.has(comment.id)
                            ? html`<form class="inline" method="post" action="${route(comments.destroy, { post, comment })}">
                                ${csrfField()}
                                ${methodField('DELETE')}
                                <button>Delete</button>
                            </form>`
                            : null
                    }</p>
                    <p>${comment.body}</p>
                </article>`,
            )}
            ${post.isPublished() ? commentForm(post) : null}
        </section>`)
}

/** The comment form for a verified user; a guest or an unverified user is told what to do first. */
function commentForm(post: Post): Html {
    const user = auth.user()
    if (user === null) return html`<p><a href="${route(login.create)}">Sign in</a> to comment.</p>`
    if (!user.hasVerifiedEmail()) {
        return html`<p><a href="${route(emailVerification.notice)}">Verify your email address</a> to comment.</p>`
    }
    return html`<form method="post" action="${route(comments.store, { post })}" novalidate>
                ${csrfField()}
                <label for="body">Comment as ${user.name}</label>
                <textarea ${field('body')} rows="4" required>${old('body', '')}</textarea>
                ${error('body')}
                <button>Add comment</button>
            </form>`
}

/** The form for a new post (`post` null) or an existing one. */
export function form(post: Loaded<Post, 'tags'> | null, message?: string): Html {
    const value = (name: string, current: string) => old(name, current)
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
