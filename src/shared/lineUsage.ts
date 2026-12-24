/**
 * How many of the line's connections are in use, read only from the account answer the app already has
 * (Xtream `player_api.php` `user_info`: `active_cons`, `max_connections`, `exp_date`, `status`). Nothing here
 * asks the panel anything: the main process keeps the last answer it received and this decides what it says.
 *
 * Same rules as the phones and TVs (elembi-mobile packages/core). The panel counts a viewer's own stream too,
 * and keeps counting a closed one for a while, so a snapshot taken while our stream was open, or shortly after
 * it closed, has ours taken off; and a play started shortly after the viewer stopped one here is never held up.
 * Once a stream has shown its picture here, an answer from before it no longer holds up a play either: the panel
 * let this device in after giving it, so only a newer answer can say the line is full.
 */

/** An account answer older than this says nothing about who is watching now (the line check's own interval). */
export const LINE_USAGE_FRESH_MS = 10 * 60_000
/** How long after our own stream closed the panel may still count it, and a new play here is never held up. */
export const OWN_STREAM_GRACE_MS = 30_000

export type LineUsageVerdict = 'full' | 'free' | 'unknown'

/** When the verdict is asked: before a title opens, or after its stream failed to open. */
export type LineUsageMoment = 'beforePlay' | 'afterFailure'

/** The last account answer, as the main process keeps it. */
export interface LineAccount {
  /** Connections the panel counts as open, ours included; null when the panel sent none or garbage. */
  activeCons: number | null
  /** Connections the subscription allows; null when missing or unreadable. */
  maxConnections: number | null
  /** End of the subscription in ms; null for none ("null", 0 or missing). */
  expiresAt: number | null
  /** The panel's own word ("Active", "Expired", "Banned", "Disabled"); null when missing. */
  status: string | null
  /** When the panel gave this answer (not when it was read from a cache). */
  fetchedAt: number
  /** Given by the one account check that follows a stream failing to open. */
  afterStreamFailure: boolean
}

/** One stream this app played: from its first picture until it was closed (null while it plays). */
export interface OwnStream {
  openedAt: number
  closedAt: number | null
}

export interface LineUsage {
  verdict: LineUsageVerdict
  /** Connections other devices hold, ours taken off; null when unknown. */
  others: number | null
  /** Connections the subscription allows; null when unknown. */
  max: number | null
}

/** A count as panels send it: a number or, more often, a string of digits. */
export function parseConnectionCount(value: unknown): number | null {
  if (typeof value === 'number') return Number.isInteger(value) && value >= 0 ? value : null
  if (typeof value !== 'string') return null
  const text = value.trim()
  return /^\d+$/.test(text) ? Number(text) : null
}

/** exp_date in Unix seconds (string or number) to ms; "null", "0", empty or missing mean no end date. */
export function readExpiry(value: unknown): number | null {
  const seconds = parseConnectionCount(value)
  return seconds && seconds > 0 ? seconds * 1000 : null
}

/** The fields of a `user_info` answer this needs; null when the answer carries no `user_info` object. */
export function readLineAccount(userInfo: unknown, fetchedAt: number, afterStreamFailure = false): LineAccount | null {
  if (typeof userInfo !== 'object' || userInfo === null || Array.isArray(userInfo)) return null
  const info = userInfo as Record<string, unknown>
  const status = typeof info.status === 'string' && info.status.trim() ? info.status.trim() : null
  return {
    activeCons: parseConnectionCount(info.active_cons),
    maxConnections: parseConnectionCount(info.max_connections),
    expiresAt: readExpiry(info.exp_date),
    status,
    fetchedAt,
    afterStreamFailure
  }
}

/** The panel's account status, folded to what the apps name; 'other' keeps the panel's own word. */
export type LineStatus = 'active' | 'expired' | 'banned' | 'disabled' | 'trial' | 'other'

export function lineStatusKind(status: string | null | undefined): LineStatus {
  const word = (status ?? '').trim().toLowerCase()
  if (word === '' || word === 'active') return 'active'
  if (word === 'expired' || word === 'banned' || word === 'disabled' || word === 'trial') return word
  return 'other'
}

/** True when the panel was counting this stream when the snapshot was taken. */
function countedAt(stream: OwnStream, at: number): boolean {
  if (stream.openedAt > at) return false
  return stream.closedAt === null || at <= stream.closedAt + OWN_STREAM_GRACE_MS
}

/** True while a stream plays here, or shortly after it closed. */
function justPlayed(streams: readonly OwnStream[], now: number): boolean {
  return streams.some((stream) => stream.closedAt === null || now - stream.closedAt <= OWN_STREAM_GRACE_MS)
}

/** True when a stream of ours showed its picture after the panel gave this answer. */
function letInSince(streams: readonly OwnStream[], at: number): boolean {
  return streams.some((stream) => stream.openedAt >= at)
}

/**
 * 'full' when other devices hold every connection the line allows, 'free' when one is left, 'unknown' when
 * the answer is missing, too old, or carries no usable limit. An answer older than ten minutes still counts
 * after a failure when it came from the check that followed that failure.
 */
export function lineUsageVerdict(
  account: LineAccount | null,
  ownStreams: readonly OwnStream[],
  now: number,
  moment: LineUsageMoment
): LineUsage {
  const unknown: LineUsage = { verdict: 'unknown', others: null, max: null }
  if (!account) return unknown
  const max = account.maxConnections
  if (max === null || max <= 0 || account.activeCons === null) return unknown
  const trusted = moment === 'afterFailure' && account.afterStreamFailure
  if (!trusted && now - account.fetchedAt > LINE_USAGE_FRESH_MS) return unknown

  const ours = ownStreams.some((stream) => countedAt(stream, account.fetchedAt))
  const others = ours ? Math.max(0, account.activeCons - 1) : account.activeCons
  /* Our own connection is being handed over (zapping, the next episode, play again): the panel may still count it, so nothing is held back. */
  if (moment === 'beforePlay' && justPlayed(ownStreams, now)) return { verdict: 'unknown', others, max }
  if (moment === 'beforePlay' && letInSince(ownStreams, account.fetchedAt)) return { verdict: 'unknown', others, max }
  return { verdict: others >= max ? 'full' : 'free', others, max }
}
