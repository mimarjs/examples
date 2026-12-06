import { now, today } from 'mimarjs'
import { type HttpRequest, json } from 'mimarjs/http'

export function show(_request: HttpRequest) {
    return json({ now: now(), today: today() })
}
