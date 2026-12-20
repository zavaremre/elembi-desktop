import type { LineHealth, LineHint } from '../shared/types'

/*
 * What the app knows about the subscription's line, and whether the panel may
 * be asked anything at all. The same states and pauses as elembi-mobile
 * (packages/core/src/lineHealth.ts).
 *
 * The reason it exists: on 2026-12-10 a phone kept sending a password the user
 * had just changed. Every refusal counted as another failed login, and the
 * portal blocked the address. A refused password is now final until the
 * viewer enters a new one, and a blocked address is left alone until the
 * block has had time to lapse.
 */

/** How a failed panel request failed, as far as the line is concerned. */
export type FailureKind =
  | 'auth'
  | 'unknownLine'
  | 'blocked'
  | 'rateLimited'
  | 'connectionReset'
  | 'connectionRefused'
  | 'timeout'
  | 'dns'
  /* This computer has no network: nothing reached the panel. */
  | 'offline'
  | 'unreachable'
  /* Says nothing about the line: a server error, a missing title. */
  | 'other'

/** A failed panel request, carrying how it failed so the line's state can follow it. */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly kind: FailureKind,
    /**
     * Cut on a connection kept open from an earlier answer, which the network may have forgotten while it sat
     * idle (a router, a firewall, a laptop waking up). That says nothing about the line until a fresh
     * connection fails too, so the gate tries once more instead of recording it.
     */
    readonly staleConnection = false,
    /** The system's own words (code, call, where in the request), without addresses; kept in the line's record. */
    readonly detail = '',
    /** Cut while the answer was being read, after it had begun: the panel answered, then the body stopped. */
    readonly whileReading = false
  ) {
    super(message)
    this.name = 'ProviderError'
  }
}

/** Long enough for the portal's block (11 minutes measured) to lapse before the next try. */
export const BLOCKED_PAUSE_MS = 15 * 60_000
export const UNREACHABLE_PAUSE_MS = 2 * 60_000
/**
 * A dropped connection is the block's signature, but also a Wi-Fi blip or a laptop lid. The first drop
 * pauses briefly; a second within this window (the retry after that pause) is read as the block.
 */
export const DROP_MEMORY_MS = 10 * 60_000
/** The account is checked at launch and on coming back to the window, never more often than this. */
export const LINE_CHECK_EVERY_MS = 10 * 60_000

export const LINE_OK: LineHealth = { state: 'ok' }

/** A connection the panel's side cut or turned away, which a block and a network blip both cause. */
export const isDrop = (kind: FailureKind): boolean => kind === 'connectionReset' || kind === 'connectionRefused'

/**
 * Login checks cut in a row, with no answer from the panel between them, after which the viewer is told the username
 * or password may have changed. Some panels answer a wrong password with a reset rather than `auth: 0`: on 2026-12-19
 * the dev app sent a password changed on 12-10 and was told only that the provider could not be reached. One cut is
 * as often the network (the gate tries it once more); two in a row on the login are the pattern.
 */
export const CREDENTIALS_HINT_AFTER_CUTS = 2

/**
 * A request the panel reset before answering, on a new connection: ECONNRESET ("read ECONNRESET", "socket hang up")
 * or EPIPE. Not a socket kept from an earlier answer that the network forgot, not a body cut after the answer began,
 * and none of refused, timed out, DNS, offline or an HTTP status, which say other things.
 */
export const isLoginCut = (error: ProviderError): boolean =>
  error.kind === 'connectionReset' && !error.staleConnection && !error.whileReading

/** The state with the hint on it; a refused password is the panel's own word and carries none. */
export function withHint(health: LineHealth, hint: LineHint | undefined): LineHealth {
  if (!hint || health.state === 'badCredentials') return health
  return { ...health, hint }
}

/**
 * The state a failure leaves the line in, or null when it says nothing about the line. 403 and 429 are
 * the panel saying so and hold at once; a dropped connection only when [lastDropAt] was a moment ago.
 */
export function healthAfter(kind: FailureKind, now: number, lastDropAt: number | null = null): LineHealth | null {
  switch (kind) {
    case 'auth':
    case 'unknownLine':
      return { state: 'badCredentials' }
    case 'blocked':
    case 'rateLimited':
      return { state: 'blocked', until: now + BLOCKED_PAUSE_MS }
    case 'connectionReset':
    case 'connectionRefused':
      return lastDropAt !== null && now - lastDropAt <= DROP_MEMORY_MS
        ? { state: 'blocked', until: now + BLOCKED_PAUSE_MS }
        : { state: 'unreachable', until: now + UNREACHABLE_PAUSE_MS }
    case 'timeout':
    case 'unreachable':
      return { state: 'unreachable', until: now + UNREACHABLE_PAUSE_MS }
    /*
     * No packet reached the panel: the name could not be looked up or this computer is offline. Holding the line
     * would only tell the viewer the provider is unreachable when their own connection is.
     */
    case 'dns':
    case 'offline':
    case 'other':
      return null
  }
}

/** False while asking the panel could only add to the trouble. */
export function mayAskPanel(health: LineHealth, now: number): boolean {
  if (health.state === 'ok') return true
  if (health.state === 'badCredentials') return false
  return now >= health.until
}

/** Whole minutes left on a pause, at least one while it lasts. */
export function minutesLeft(health: LineHealth, now: number): number {
  if (health.state !== 'blocked' && health.state !== 'unreachable') return 0
  return Math.max(1, Math.ceil((health.until - now) / 60_000))
}

/**
 * A pause that has run out reads as ok, so nobody is shown an expired notice. A hint outlives it: the panel may be
 * asked again, but nothing it has said since makes the details any likelier to be right.
 */
export function current(health: LineHealth, now: number): LineHealth {
  if (health.state === 'ok' || health.state === 'badCredentials' || now < health.until) return health
  return withHint(LINE_OK, health.hint)
}

/**
 * A health read back from disk after a restart (line.ts), checked as mobile's restoredLineHealth checks its own
 * (packages/core/src/lineHealth.ts). A refusal stays until new details are entered; a pause keeps its end. A record
 * of any other shape reads as ok: a "blocked" without an end used to compare as never over, holding the line for
 * good. An end further off than a pause lasts (the clock was ahead when it was written, then set right) is cut to
 * one pause, so a corrected clock cannot hold the line, and with it the password renewal, for hours.
 */
export function restoredHealth(saved: unknown, now: number): LineHealth {
  if (typeof saved !== 'object' || saved === null) return LINE_OK
  const record = saved as Record<string, unknown>
  if (record.state === 'badCredentials') return { state: 'badCredentials' }
  /* Only the one hint there is; anything else in its place is dropped rather than shown. */
  const hint: LineHint | undefined = record.hint === 'credentials' ? 'credentials' : undefined
  if (record.state === 'ok') return withHint(LINE_OK, hint)
  if ((record.state !== 'blocked' && record.state !== 'unreachable') || typeof record.until !== 'number') return LINE_OK
  const longest = record.state === 'blocked' ? BLOCKED_PAUSE_MS : UNREACHABLE_PAUSE_MS
  const until = Math.min(record.until, now + longest)
  return withHint(until > now ? { state: record.state, until } : LINE_OK, hint)
}
