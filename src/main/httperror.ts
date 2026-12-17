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
 * kept at the end so a report still carries enough to diagnose.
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

type NetReason = 'timeout' | 'dns' | 'connectionRefused' | 'noConnection' | 'connectionReset' | 'tls' | 'unknown'

/* Node's fetch says only "fetch failed"; the system's reason is on the cause. */
function netReason(error: unknown): NetReason {
  if (!(error instanceof Error)) return 'unknown'
  if (error.name === 'AbortError') return 'timeout'
  const cause = error.cause instanceof Error ? error.cause : null
  const detail = `${error.message} ${cause?.message ?? ''} ${(cause as NodeJS.ErrnoException | null)?.code ?? ''}`
  if (/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(detail)) return 'dns'
  if (/ECONNREFUSED/i.test(detail)) return 'connectionRefused'
  /* No connection at all, which is a server that is down or one that drops this address, not a slow answer. */
  if (/UND_ERR_CONNECT_TIMEOUT|ETIMEDOUT|EHOSTUNREACH|ENETUNREACH/i.test(detail)) return 'noConnection'
  /* The signature of the block this provider applied in October. */
  if (/ECONNRESET|socket hang up|terminated|UND_ERR_SOCKET/i.test(detail)) return 'connectionReset'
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

/** A readable explanation for a response that came back with a failing status. */
export function describeStatus(url: string, status: number, provider = isProviderUrl(url)): string {
  const reason = provider ? providerReason(status) : isTmdbUrl(url) ? tmdbReason(status) : t('err.http.serviceRefused')
  return `${reason} (HTTP ${status})`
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
  if (reason === 'dns') return t('err.net.dns', { where })
  if (reason === 'connectionRefused') return t('err.net.refused', { where })
  if (reason === 'noConnection') return t('err.net.noConnection', { where })
  if (reason === 'connectionReset') return t('err.net.reset', { where })
  if (reason === 'tls') return t('err.net.tls', { where })
  return t('err.net.unreachable', { where })
}
