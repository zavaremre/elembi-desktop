import { subscribe } from 'node:diagnostics_channel'
import { describeFailure, networkKind, ProviderError } from './httperror'
import { panelHeaders } from './userAgent'

/*
 * fetch for the panel, telling a dead kept-alive socket apart from a panel that drops us.
 *
 * Node's fetch (undici) keeps the panel's connection open after an answer, for as long as the
 * panel's Keep-Alive hint allows (up to 10 minutes). If anything on the way forgets that
 * connection while it sits idle (a home router's NAT, the panel's firewall, a laptop that slept,
 * a network change), the next request is written into a dead socket and comes back as a reset.
 * undici does not retry it. A reset is also the signature of the panel's block, so the gate used
 * to hold the line for 15 minutes after every idle gap.
 *
 * undici reports each connection it opens on a diagnostics channel. A reset on a request for
 * which no connection was opened, shortly after an answer from the same host, went out on a
 * reused socket: it is marked stale and the gate tries once more on a fresh one.
 */

/** undici keeps an idle socket at most this long (keepAliveMaxTimeout), so only then can one be reused. */
const POOL_WINDOW_MS = 10 * 60_000

/** Connection attempts per host (host[:port], as URL.host spells it). */
const attempts = new Map<string, number>()
const answeredAt = new Map<string, number>()

function noteConnect(message: unknown): void {
  const host = (message as { connectParams?: { host?: unknown } } | null)?.connectParams?.host
  if (typeof host === 'string') attempts.set(host, (attempts.get(host) ?? 0) + 1)
}

/* Any answer leaves its socket in the pool, the badge lookups' included, so all are counted here. */
function noteHeaders(message: unknown): void {
  const origin = (message as { request?: { origin?: unknown } } | null)?.request?.origin
  if (typeof origin !== 'string') return
  try {
    answeredAt.set(new URL(origin).host, Date.now())
  } catch {
    /* Not an origin this module can match against; nothing to remember. */
  }
}

subscribe('undici:client:beforeConnect', noteConnect)
subscribe('undici:request:headers', noteHeaders)

/** The panel's answer, or a ProviderError naming why none came. Callers hold the gate (withProvider). */
export async function panelFetch(url: string | URL, init: RequestInit = {}): Promise<Response> {
  const href = url.toString()
  const host = new URL(href).host
  const before = attempts.get(host) ?? 0
  const lastAnswer = answeredAt.get(host)
  const pooled = lastAnswer !== undefined && Date.now() - lastAnswer < POOL_WINDOW_MS
  try {
    return await fetch(href, { ...init, headers: panelHeaders(init.headers) })
  } catch (error) {
    const kind = networkKind(error)
    const reused = pooled && (attempts.get(host) ?? 0) === before
    throw new ProviderError(describeFailure(href, error, true), kind, kind === 'connectionReset' && reused)
  }
}

/**
 * Reads an answer's body, naming a body the panel cut off or that did not arrive in time as the drop or timeout it
 * is. fetch resolves once the headers are in; a firewall that cuts the multi-megabyte lists after that point used
 * to surface as a bare "terminated", which the gate did not count. The line then stayed open, and every page and
 * every caller waiting on the same list sent it again, each on a new connection: eleven requests at launch instead
 * of eight, and the full lists again on every page change, against a panel that was already cutting us off.
 * A body that arrived whole but is not JSON says nothing about the line and is passed on as it is.
 */
export async function readPanelBody<T>(url: string | URL, read: () => Promise<T>): Promise<T> {
  try {
    return await read()
  } catch (error) {
    if (error instanceof SyntaxError) throw error
    throw new ProviderError(describeFailure(url.toString(), error, true), networkKind(error))
  }
}
