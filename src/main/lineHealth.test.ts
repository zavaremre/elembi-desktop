import { describe, expect, it } from 'vitest'
import {
  BLOCKED_PAUSE_MS,
  current,
  DROP_MEMORY_MS,
  healthAfter,
  isLoginCut,
  LINE_OK,
  mayAskPanel,
  minutesLeft,
  ProviderError,
  restoredHealth,
  UNREACHABLE_PAUSE_MS,
  withHint
} from './lineHealth'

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
    for (const kind of ['timeout', 'unreachable'] as const) {
      expect(healthAfter(kind, NOW)).toEqual({ state: 'unreachable', until: NOW + UNREACHABLE_PAUSE_MS })
    }
  })

  it('leaves the line alone for failures that say nothing about it', () => {
    expect(healthAfter('other', NOW)).toBeNull()
  })

  it('does not hold the line when nothing reached the panel: no internet, or a name that could not be looked up', () => {
    expect(healthAfter('offline', NOW)).toBeNull()
    expect(healthAfter('dns', NOW)).toBeNull()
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

describe('restoredHealth', () => {
  it('keeps a refused password across a restart, however long ago', () => {
    const restored = restoredHealth({ state: 'badCredentials' }, NOW + 7 * 24 * 3600_000)
    expect(restored).toEqual({ state: 'badCredentials' })
    expect(mayAskPanel(restored, NOW)).toBe(false)
  })

  it('keeps a pause to its end, neither shortened nor started again', () => {
    const until = NOW + BLOCKED_PAUSE_MS
    expect(restoredHealth({ state: 'blocked', until }, NOW + 60_000)).toEqual({ state: 'blocked', until })
    expect(restoredHealth({ state: 'blocked', until }, until)).toEqual(LINE_OK)
    const away = NOW + UNREACHABLE_PAUSE_MS
    expect(restoredHealth({ state: 'unreachable', until: away }, NOW + 1000)).toEqual({ state: 'unreachable', until: away })
  })

  it('cuts a pause the clock pushed too far to one pause', () => {
    expect(restoredHealth({ state: 'blocked', until: NOW + 10 * BLOCKED_PAUSE_MS }, NOW)).toEqual({
      state: 'blocked',
      until: NOW + BLOCKED_PAUSE_MS
    })
    expect(restoredHealth({ state: 'unreachable', until: NOW + 24 * 3600_000 }, NOW)).toEqual({
      state: 'unreachable',
      until: NOW + UNREACHABLE_PAUSE_MS
    })
  })

  it('reads a record it does not understand as ok instead of holding the line for good', () => {
    for (const saved of [null, undefined, 'blocked', {}, { state: 'blocked' }, { state: 'unreachable', until: '1' }, { state: 'paused', until: NOW + 1000 }]) {
      expect(restoredHealth(saved, NOW)).toEqual(LINE_OK)
    }
  })
})

describe('the credentials hint', () => {
  it('counts a reset before any answer on a new connection, and nothing else', () => {
    expect(isLoginCut(new ProviderError('reset', 'connectionReset'))).toBe(true)
    /* A socket kept from an earlier answer that the network forgot, and a body cut after the answer began. */
    expect(isLoginCut(new ProviderError('reset', 'connectionReset', true))).toBe(false)
    expect(isLoginCut(new ProviderError('cut', 'connectionReset', false, '', true))).toBe(false)
    for (const kind of ['connectionRefused', 'timeout', 'dns', 'offline', 'unreachable', 'auth', 'blocked', 'rateLimited', 'other'] as const) {
      expect(isLoginCut(new ProviderError(kind, kind))).toBe(false)
    }
  })

  it('rides on a pause, never on the panel’s own refusal', () => {
    expect(withHint({ state: 'unreachable', until: NOW }, 'credentials')).toEqual({ state: 'unreachable', until: NOW, hint: 'credentials' })
    expect(withHint({ state: 'badCredentials' }, 'credentials')).toEqual({ state: 'badCredentials' })
    expect(withHint(LINE_OK, undefined)).toBe(LINE_OK)
  })

  it('outlives the pause: the panel may be asked again, the details are still in doubt', () => {
    const held = { state: 'unreachable' as const, until: NOW + 1000, hint: 'credentials' as const }
    expect(current(held, NOW)).toBe(held)
    expect(current(held, NOW + 1000)).toEqual({ state: 'ok', hint: 'credentials' })
    expect(mayAskPanel(current(held, NOW + 1000), NOW + 1000)).toBe(true)
  })

  it('is kept across a restart, during the pause and after it, and only the one hint there is', () => {
    const until = NOW + UNREACHABLE_PAUSE_MS
    expect(restoredHealth({ state: 'unreachable', until, hint: 'credentials' }, NOW)).toEqual({ state: 'unreachable', until, hint: 'credentials' })
    expect(restoredHealth({ state: 'unreachable', until, hint: 'credentials' }, until)).toEqual({ state: 'ok', hint: 'credentials' })
    expect(restoredHealth({ state: 'ok', hint: 'credentials' }, NOW)).toEqual({ state: 'ok', hint: 'credentials' })
    expect(restoredHealth({ state: 'blocked', until, hint: 'banned' }, NOW)).toEqual({ state: 'blocked', until })
    expect(restoredHealth({ state: 'badCredentials', hint: 'credentials' }, NOW)).toEqual({ state: 'badCredentials' })
  })
})
