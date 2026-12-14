import { describe, expect, it } from 'vitest'
import { BLOCKED_PAUSE_MS, current, DROP_MEMORY_MS, healthAfter, mayAskPanel, minutesLeft, UNREACHABLE_PAUSE_MS } from './lineHealth'

const NOW = 1_000_000

describe('healthAfter', () => {
  it('holds the line for good on a refused password or an unknown line', () => {
    expect(healthAfter('auth', NOW)).toEqual({ state: 'badCredentials' })
    expect(healthAfter('unknownLine', NOW)).toEqual({ state: 'badCredentials' })
  })

  it('reads a firewall answer as a block, not as a wrong password', () => {
    for (const kind of ['blocked', 'rateLimited'] as const) {
      expect(healthAfter(kind, NOW)).toEqual({ state: 'blocked', until: NOW + BLOCKED_PAUSE_MS })
    }
  })

  it('pauses briefly on a first dropped connection and holds on a second one soon after', () => {
    for (const kind of ['connectionReset', 'connectionRefused'] as const) {
      expect(healthAfter(kind, NOW)).toEqual({ state: 'unreachable', until: NOW + UNREACHABLE_PAUSE_MS })
      expect(healthAfter(kind, NOW, NOW - UNREACHABLE_PAUSE_MS)).toEqual({ state: 'blocked', until: NOW + BLOCKED_PAUSE_MS })
      expect(healthAfter(kind, NOW, NOW - DROP_MEMORY_MS - 1)).toEqual({ state: 'unreachable', until: NOW + UNREACHABLE_PAUSE_MS })
    }
  })

  it('pauses briefly when the panel cannot be reached', () => {
    for (const kind of ['timeout', 'dns', 'unreachable'] as const) {
      expect(healthAfter(kind, NOW)).toEqual({ state: 'unreachable', until: NOW + UNREACHABLE_PAUSE_MS })
    }
  })

  it('leaves the line alone for failures that say nothing about it', () => {
    expect(healthAfter('other', NOW)).toBeNull()
  })
})

describe('mayAskPanel', () => {
  it('asks again only once a pause has run out, and never after a refusal', () => {
    expect(mayAskPanel({ state: 'ok' }, NOW)).toBe(true)
    expect(mayAskPanel({ state: 'badCredentials' }, NOW + 10 * BLOCKED_PAUSE_MS)).toBe(false)
    expect(mayAskPanel({ state: 'blocked', until: NOW + 1 }, NOW)).toBe(false)
    expect(mayAskPanel({ state: 'blocked', until: NOW }, NOW)).toBe(true)
  })
})

describe('minutesLeft and current', () => {
  it('rounds a pause up and reads an expired one as ok', () => {
    expect(minutesLeft({ state: 'blocked', until: NOW + 61_000 }, NOW)).toBe(2)
    expect(minutesLeft({ state: 'unreachable', until: NOW + 5_000 }, NOW)).toBe(1)
    expect(current({ state: 'blocked', until: NOW }, NOW)).toEqual({ state: 'ok' })
    expect(current({ state: 'badCredentials' }, NOW)).toEqual({ state: 'badCredentials' })
  })
})
