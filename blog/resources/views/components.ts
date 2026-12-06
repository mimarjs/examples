import { errors, type Html, html } from 'mimarjs/view'

/** The attributes every field shares: its name, and whether the last submission got it wrong. */
export function field(name: string) {
    return {
        id: name,
        name,
        'aria-invalid': errors.has(name) ? 'true' : false,
        'aria-describedby': errors.has(name) ? `${name}-error` : false,
    }
}

/** The first error for a field, under it. */
export function error(name: string): Html | null {
    const message = errors.first(name)
    return message === null ? null : html`<p class="error" id="${name}-error">${message}</p>`
}

/** A message flashed by the last request: “Saved.” */
export function status(message: string | undefined): Html | null {
    return message === undefined ? null : html`<p class="status" role="status">${message}</p>`
}

/** A date, or “Draft” for a post with none. */
export function date(instant: Temporal.Instant | null, none = 'Draft'): Html {
    if (instant === null) return html`<span>${none}</span>`
    return html`<time datetime="${instant.toString()}">${instant.toZonedDateTimeISO('UTC').toPlainDate().toString()}</time>`
}
