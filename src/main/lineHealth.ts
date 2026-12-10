import type { LineHealth } from '../shared/types'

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
  | 'unreachable'
  /* Says nothing about the line: a server error, a missing title. */
  | 'other'

/** A failed panel request, carrying how it failed so the line's state can follow it. */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly kind: FailureKind
  ) {
    super(message)
    this.name = 'ProviderError'
  }
}

/** Long enough for the portal's block (11 minutes measured) to lapse before the next try. */
export const BLOCKED_PAUSE_MS = 15 * 60_000
export const UNREACHABLE_PAUSE_MS = 2 * 60_000
/** The account is checked at launch and on coming back to the window, never more often than this. */
export const LINE_CHECK_EVERY_MS = 10 * 60_000

export const LINE_OK: LineHealth = { state: 'ok' }

/** The state a failure leaves the line in, or null when it says nothing about the line. */
export function healthAfter(kind: FailureKind, now: number): LineHealth | null {
  switch (kind) {
    case 'auth':
    case 'unknownLine':
      return { state: 'badCredentials' }
    case 'blocked':
    case 'rateLimited':
    case 'connectionReset':
    case 'connectionRefused':
      return { state: 'blocked', until: now + BLOCKED_PAUSE_MS }
    case 'timeout':
    case 'dns':
    case 'unreachable':
      return { state: 'unreachable', until: now + UNREACHABLE_PAUSE_MS }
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

/** A pause that has run out reads as ok, so nobody is shown an expired notice. */
export function current(health: LineHealth, now: number): LineHealth {
  return health.state !== 'ok' && health.state !== 'badCredentials' && now >= health.until ? LINE_OK : health
}
