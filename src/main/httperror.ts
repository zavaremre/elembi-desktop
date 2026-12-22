import { isProviderUrl } from './ratelimit'
import { t } from './i18n'
import type { FailureKind } from './lineHealth'
export { ProviderError } from './lineHealth'

/**
 * Turns a failed request into something worth reading.
 *
 * The raw form — "HTTP 404 — http://host:8080/player_api.php?username=…" — is a
 * developer's note: it names no cause, suggests no next step, and puts the
 * subscriber's username on screen. What a viewer needs to know is whether the
 * address is wrong, the subscription is over, or the panel has shut them out,
 * because each of those is a different thing to do about it. The status code is
 * not shown (decision 2026-12-20: no technical codes on screen); statusDetail
 * says it in the log and in the line's record instead.
 */

/**
 * How a panel's failing status bears on the line. 403 is this panel family's
 * firewall holding the address, not a wrong password: read as one, it sent
 * viewers back to log in again, which is what deepens the block. A 404 means
 * the line is gone only when the account itself was asked; any other endpoint
 * answers it for a single missing title.
 */
export function statusKind(status: number, accountCheck: boolean): FailureKind {
  if (status === 401) return 'auth'
  if (status === 403) return 'blocked'
  if (status === 404) return accountCheck ? 'unknownLine' : 'other'
  if (status === 429) return 'rateLimited'
  return 'other'
}

/**
 * True for a player_api answer to a catalogue or title action that is the panel refusing the details: a panel
 * answers a wrong password with HTTP 200 and `{"user_info":{"auth":0}}` whatever was asked. Read as a list,
 * that answer said nothing about the line, so a refused first launch with no catalogue cached sent three
 * requests (both channel lists, then the guide's 401) instead of stopping at the first. The bare login call
 * is left to its callers, which read `auth` themselves (connect, status, checkLine).
 */
export function isRefusedAnswer(url: string, body: unknown): boolean {
  let action: string | null
  try {
    const parsed = new URL(url)
    if (!parsed.pathname.endsWith('/player_api.php')) return false
    action = parsed.searchParams.get('action')
  } catch {
    return false
  }
  if (!action || typeof body !== 'object' || body === null || Array.isArray(body)) return false
  const user = (body as { user_info?: unknown }).user_info
  if (typeof user !== 'object' || user === null) return false
  const auth = (user as { auth?: unknown }).auth
  return auth === 0 || auth === '0'
}

type NetReason = 'timeout' | 'offline' | 'dns' | 'connectionRefused' | 'noConnection' | 'connectionReset' | 'tls' | 'unknown'

/* The system's code: on the error itself (node:http) or on its cause (fetch says only "fetch failed"). */
function errorText(error: Error): string {
  const cause = error.cause instanceof Error ? error.cause : null
  const code = (error as NodeJS.ErrnoException).code ?? ''
  const causeCode = (cause as NodeJS.ErrnoException | null)?.code ?? ''
  return `${error.message} ${code} ${cause?.message ?? ''} ${causeCode}`
}

function netReason(error: unknown): NetReason {
  if (!(error instanceof Error)) return 'unknown'
  if (error.name === 'AbortError') return 'timeout'
  const detail = errorText(error)
  /*
   * This computer has no way out (Wi-Fi off, no network yet after waking) or could not look any name up at the
   * moment. Nothing reached the panel, so it says nothing about the line.
   */
  if (/ENETUNREACH|ENETDOWN|EADDRNOTAVAIL|EAI_AGAIN/i.test(detail)) return 'offline'
  if (/ENOTFOUND|getaddrinfo/i.test(detail)) return 'dns'
  if (/ECONNREFUSED/i.test(detail)) return 'connectionRefused'
  /* No connection at all, which is a server that is down or one that drops this address, not a slow answer. */
  if (/UND_ERR_CONNECT_TIMEOUT|ETIMEDOUT|EHOSTUNREACH/i.test(detail)) return 'noConnection'
  /* The connection was closed or reset before the answer was whole: a firewall, or a network that dropped it. */
  if (/ECONNRESET|socket hang up|terminated|aborted|UND_ERR_SOCKET|EPIPE/i.test(detail)) return 'connectionReset'
  if (/certificate|SSL|TLS/i.test(detail)) return 'tls'
  return 'unknown'
}

/** How a request that got no response bears on the line. */
export function networkKind(error: unknown): FailureKind {
  const reason = netReason(error)
  if (reason === 'noConnection' || reason === 'unknown') return 'unreachable'
  if (reason === 'tls') return 'other'
  return reason
}

/**
 * The system's own words for a failure, for the line's record (line-health.json): its code, the call that failed and
 * where in the request it happened ("new connection", "reused connection", "body"). Addresses are removed, so the
 * record never holds the panel's host or IP. Without it, a held line on 2026-12-19 could only say "connection
 * reset", not whether the panel, the network or the app had closed it.
 */
export function failureDetail(error: unknown, phase: 'new' | 'reused' | 'body'): string {
  const where = phase === 'body' ? 'while reading the answer' : phase === 'reused' ? 'on a reused connection' : 'on a new connection'
  if (!(error instanceof Error)) return `${String(error)} ${where}`.slice(0, 200)
  const pick = (e: Error): string => {
    const errno = e as NodeJS.ErrnoException
    return [e.name !== 'Error' ? e.name : '', errno.code ?? '', errno.syscall ?? '', e.message].filter(Boolean).join(' ')
  }
  const cause = error.cause instanceof Error ? ` <- ${pick(error.cause)}` : ''
  const text = `${pick(error)}${cause} ${where}`
  return text
    .replace(/\b\d{1,3}(\.\d{1,3}){3}(:\d+)?\b/g, '<address>')
    .replace(/\[?[0-9a-f]*:[0-9a-f:]+\]?(:\d+)?/gi, (match) => (match.split(':').length > 2 ? '<address>' : match))
    .replace(/https?:\/\/\S+/gi, '<url>')
    .replace(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}(:\d+)?\b/gi, '<host>')
    .slice(0, 200)
}

function providerReason(status: number): string {
  if (status === 401) return t('err.http.auth')
  if (status === 403) return t('err.http.blocked')
  if (status === 404) {
    /* Measured on this provider: a line removed from the streaming server
       answers 404 to credentialed requests while still answering 401 without
       them, so a missing subscription is the likelier cause than a typo. */
    return t('err.http.unknownLine')
  }
  if (status === 429) return t('err.http.rateLimited')
  if (status === 402) return t('err.http.unpaid')
  if (status >= 500) return t('err.http.providerServer')
  return t('err.http.providerRefused')
}

function tmdbReason(status: number): string {
  if (status === 401) return t('err.http.tmdbKey')
  if (status === 404) return t('err.http.tmdbMissing')
  if (status === 429) return t('err.http.tmdbRate')
  if (status >= 500) return t('err.http.tmdbServer')
  return t('err.http.tmdbRefused')
}

/*
 * Only TMDB's own hosts are TMDB. Any other service (the sports feed, a future one) failing used to be worded as
 * TMDB's, so a 401 from it told viewers the TMDB key was wrong. It is named as a server, not as TMDB or the panel.
 */
function isTmdbUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname
    return host === 'themoviedb.org' || host.endsWith('.themoviedb.org') || host === 'tmdb.org' || host.endsWith('.tmdb.org')
  } catch {
    return false
  }
}

/** A readable explanation for a response that came back with a failing status, without the status itself. */
export function describeStatus(url: string, status: number, provider = isProviderUrl(url)): string {
  return provider ? providerReason(status) : isTmdbUrl(url) ? tmdbReason(status) : t('err.http.serviceRefused')
}

/** A service other than the panel answered, and not with what was asked. */
export class AnswerError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
    this.name = 'AnswerError'
  }
}

/** Answers about the caller or the moment rather than about what was asked: signed out, refused, timed out, too many. */
const TRY_LATER = new Set([401, 403, 408, 429])

/** Whether the service took the question and has nothing for it, so that asking again would change nothing. */
export function isNoSuchThing(error: unknown): boolean {
  return error instanceof AnswerError && error.status >= 400 && error.status < 500 && !TRY_LATER.has(error.status)
}

/**
 * The status the viewer is no longer shown, for the log and the line's record (line-health.json cause.detail): who
 * answered, the code and what was asked. Never the address or the query: a panel's carries the username and password,
 * so of a panel's path only its last part (player_api.php, xmltv.php) and the action are kept.
 */
export function statusDetail(url: string, status: number, provider = isProviderUrl(url)): string {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return `HTTP ${status}`
  }
  if (provider) {
    const action = parsed.searchParams.get('action')
    const file = parsed.pathname.split('/').pop() ?? ''
    return [`HTTP ${status}`, 'panel', file, action ? `action=${action}` : ''].filter(Boolean).join(' ')
  }
  return `HTTP ${status} ${isTmdbUrl(url) ? 'TMDB' : 'service'} ${parsed.pathname}`
}

/**
 * The same for a request that never got a response. These arrive as opaque
 * fetch failures, so the shape of the error is all there is to go on.
 */
export function describeFailure(url: string, error: unknown, provider = isProviderUrl(url)): string {
  /* A panel being checked before it is saved is still the panel, though its host is not the saved one yet. */
  const where = t(provider ? 'err.where.provider' : isTmdbUrl(url) ? 'err.where.tmdb' : 'err.where.service')
  const reason = netReason(error)
  if (reason === 'timeout') return t('err.net.timeout', { where })
  if (reason === 'offline') return t('err.net.offline')
  if (reason === 'dns') return t('err.net.dns', { where })
  if (reason === 'connectionRefused') return t('err.net.refused', { where })
  if (reason === 'noConnection') return t('err.net.noConnection', { where })
  if (reason === 'connectionReset') return t('err.net.reset', { where })
  if (reason === 'tls') return t('err.net.tls', { where })
  return t('err.net.unreachable', { where })
}
