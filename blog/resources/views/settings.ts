import { route } from 'mimarjs/routing'
import { csrfField, type Html, html, methodField, old } from 'mimarjs/view'
import * as settings from 'app/http/handlers/settings'
import type { ApiToken } from 'app/models/api-token'
import type { User } from 'app/models/user'
import { date, error, field, status } from './components.ts'
import { layout } from './layout.ts'

export interface SettingsPage {
    readonly user: User
    readonly tokens: readonly ApiToken[]
    /** A token made by the last request, shown this once. */
    readonly plain?: string | undefined
    readonly status?: string | undefined
}

function token(row: ApiToken): Html {
    return html`<tr>
            <td>${row.name}</td>
            <td><code>${row.prefix}…</code></td>
            <td>${date(row.createdAt, '')}</td>
            <td>${date(row.lastUsedAt, 'Never')}</td>
            <td><form method="post" action="${route(settings.revokeToken, { token: row })}">
                ${csrfField()}
                ${methodField('DELETE')}
                <button>Revoke</button>
            </form></td>
        </tr>`
}

export function account(page: SettingsPage): Html {
    return layout(html`<h1>Settings</h1>
        ${status(page.status)}
        <p>Signed in as <strong>${page.user.name}</strong>, ${page.user.email}${page.user.hasVerifiedEmail() ? null : ' (not verified yet)'}.</p>
        <h2>API tokens</h2>
        <p>A token lets a script write to the blog's API: send it as <code>Authorization: Bearer <em>token</em></code>.</p>
        ${
            page.plain === undefined
                ? null
                : html`<p class="status" role="status">Your new token: <code>${page.plain}</code>. Copy it now: it is not shown again.</p>`
        }
        ${
            page.tokens.length === 0
                ? html`<p>No tokens yet.</p>`
                : html`<table>
                    <thead><tr><th>Name</th><th>Starts with</th><th>Made</th><th>Last used</th><th></th></tr></thead>
                    <tbody>${page.tokens.map(token)}</tbody>
                </table>`
        }
        <form method="post" action="${route(settings.createToken)}" novalidate>
            ${csrfField()}
            <label for="name">New token's name, to tell where it is used</label>
            <input ${field('name')} value="${old('name', '')}" maxlength="80" required>
            ${error('name')}
            <button>Make a token</button>
        </form>`)
}
