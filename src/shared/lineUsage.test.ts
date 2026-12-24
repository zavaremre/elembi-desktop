import { describe, expect, it } from 'vitest'
import {
  LINE_USAGE_FRESH_MS,
  lineUsageVerdict,
  OWN_STREAM_GRACE_MS,
  lineStatusKind,
  parseConnectionCount,
  readExpiry,
  readLineAccount,
  type LineAccount
} from './lineUsage'

const NOW = 1_800_000_000_000

function account(patch: Partial<LineAccount> = {}): LineAccount {
  return { activeCons: 1, maxConnections: 1, expiresAt: null, status: 'Active', fetchedAt: NOW - 1_000, afterStreamFailure: false, ...patch }
}

describe('parseConnectionCount', () => {
  it('reads the strings panels send', () => {
    expect(parseConnectionCount('2')).toBe(2)
    expect(parseConnectionCount(' 0 ')).toBe(0)
    expect(parseConnectionCount(3)).toBe(3)
  })
  it('refuses what is not a whole count', () => {
    expect(parseConnectionCount('')).toBeNull()
    expect(parseConnectionCount('abc')).toBeNull()
    expect(parseConnectionCount('1.5')).toBeNull()
    expect(parseConnectionCount(-1)).toBeNull()
    expect(parseConnectionCount(null)).toBeNull()
    expect(parseConnectionCount(undefined)).toBeNull()
  })
})

describe('readExpiry', () => {
  it('turns Unix seconds into ms', () => {
    expect(readExpiry('1829243724')).toBe(1_829_243_724_000)
  })
  it('reads no end date from null, "null" and 0', () => {
    expect(readExpiry(null)).toBeNull()
    expect(readExpiry('null')).toBeNull()
    expect(readExpiry('0')).toBeNull()
  })
})

describe('readLineAccount', () => {
  it('keeps the four fields and when they arrived', () => {
    expect(
      readLineAccount({ auth: 1, status: 'Active', exp_date: '1829243724', max_connections: '2', active_cons: '1' }, NOW, true)
    ).toEqual({ activeCons: 1, maxConnections: 2, expiresAt: 1_829_243_724_000, status: 'Active', fetchedAt: NOW, afterStreamFailure: true })
  })
  it('has nothing to keep without a user_info object', () => {
    expect(readLineAccount(undefined, NOW)).toBeNull()
    expect(readLineAccount('x', NOW)).toBeNull()
    expect(readLineAccount([], NOW)).toBeNull()
  })
  it('leaves unreadable fields empty', () => {
    expect(readLineAccount({ max_connections: 'unlimited', active_cons: null, status: '' }, NOW)).toMatchObject({
      activeCons: null,
      maxConnections: null,
      status: null
    })
  })
})

describe('lineUsageVerdict', () => {
  it('is full when another device holds the only connection', () => {
    expect(lineUsageVerdict(account(), [], NOW, 'beforePlay')).toEqual({ verdict: 'full', others: 1, max: 1 })
  })

  it('is free while a connection is left', () => {
    expect(lineUsageVerdict(account({ activeCons: 1, maxConnections: 2 }), [], NOW, 'beforePlay').verdict).toBe('free')
    expect(lineUsageVerdict(account({ activeCons: 0 }), [], NOW, 'beforePlay').verdict).toBe('free')
  })

  it('is full when more are open than allowed', () => {
    expect(lineUsageVerdict(account({ activeCons: 3, maxConnections: 2 }), [], NOW, 'beforePlay')).toEqual({ verdict: 'full', others: 3, max: 2 })
  })

  it('knows nothing without an answer or a limit', () => {
    expect(lineUsageVerdict(null, [], NOW, 'beforePlay').verdict).toBe('unknown')
    expect(lineUsageVerdict(account({ maxConnections: 0 }), [], NOW, 'beforePlay').verdict).toBe('unknown')
    expect(lineUsageVerdict(account({ maxConnections: null }), [], NOW, 'beforePlay').verdict).toBe('unknown')
    expect(lineUsageVerdict(account({ activeCons: null }), [], NOW, 'beforePlay').verdict).toBe('unknown')
  })

  it('takes an answer older than ten minutes for unknown', () => {
    const old = account({ fetchedAt: NOW - LINE_USAGE_FRESH_MS - 1 })
    expect(lineUsageVerdict(old, [], NOW, 'beforePlay').verdict).toBe('unknown')
    expect(lineUsageVerdict(old, [], NOW, 'afterFailure').verdict).toBe('unknown')
    expect(lineUsageVerdict(account({ fetchedAt: NOW - LINE_USAGE_FRESH_MS }), [], NOW, 'beforePlay').verdict).toBe('full')
  })

  it('trusts an old answer after a failure when the follow-up check gave it', () => {
    const old = account({ fetchedAt: NOW - LINE_USAGE_FRESH_MS - 60_000, afterStreamFailure: true })
    expect(lineUsageVerdict(old, [], NOW, 'afterFailure').verdict).toBe('full')
    expect(lineUsageVerdict(old, [], NOW, 'beforePlay').verdict).toBe('unknown')
  })

  it('does not count our own stream open at the snapshot', () => {
    const snapshot = account({ fetchedAt: NOW - 120_000 })
    const playing = [{ openedAt: NOW - 300_000, closedAt: NOW - 100_000 }]
    expect(lineUsageVerdict(snapshot, playing, NOW, 'afterFailure')).toEqual({ verdict: 'free', others: 0, max: 1 })
  })

  it('does not count our stream within 30 s after it closed', () => {
    const closed = [{ openedAt: NOW - 300_000, closedAt: NOW - 200_000 }]
    const lagging = account({ fetchedAt: NOW - 200_000 + OWN_STREAM_GRACE_MS })
    expect(lineUsageVerdict(lagging, closed, NOW, 'beforePlay').verdict).toBe('free')
    const later = account({ fetchedAt: NOW - 200_000 + OWN_STREAM_GRACE_MS + 1 })
    expect(lineUsageVerdict(later, closed, NOW, 'beforePlay').verdict).toBe('full')
  })

  it('counts a stream that opened after the snapshot as not ours to take off', () => {
    const snapshot = account({ fetchedAt: NOW - 200_000 })
    const after = [{ openedAt: NOW - 100_000, closedAt: NOW - 90_000 }]
    expect(lineUsageVerdict(snapshot, after, NOW, 'afterFailure')).toEqual({ verdict: 'full', others: 1, max: 1 })
  })

  it('does not ask again once a stream has played here since the answer', () => {
    const snapshot = account({ fetchedAt: NOW - 200_000 })
    const played = [{ openedAt: NOW - 190_000, closedAt: NOW - 90_000 }]
    expect(lineUsageVerdict(snapshot, [], NOW, 'beforePlay').verdict).toBe('full')
    expect(lineUsageVerdict(snapshot, played, NOW, 'beforePlay').verdict).toBe('unknown')
  })

  it('asks again when a newer answer says other devices hold the line', () => {
    const played = [{ openedAt: NOW - 190_000, closedAt: NOW - 90_000 }]
    const newer = account({ fetchedAt: NOW - 10_000 })
    expect(lineUsageVerdict(newer, played, NOW, 'beforePlay')).toEqual({ verdict: 'full', others: 1, max: 1 })
  })

  it('never takes off below zero', () => {
    expect(lineUsageVerdict(account({ activeCons: 0 }), [{ openedAt: NOW - 5_000, closedAt: null }], NOW, 'afterFailure').others).toBe(0)
  })

  it('never holds up a play started within 30 s after the viewer stopped one here', () => {
    const snapshot = account({ fetchedAt: NOW - 40_000, activeCons: 2, maxConnections: 1 })
    const stopped = [{ openedAt: NOW - 50_000, closedAt: NOW - OWN_STREAM_GRACE_MS }]
    expect(lineUsageVerdict(snapshot, stopped, NOW, 'beforePlay').verdict).toBe('unknown')
    const longAgo = [{ openedAt: NOW - 50_000, closedAt: NOW - OWN_STREAM_GRACE_MS - 1 }]
    expect(lineUsageVerdict(snapshot, longAgo, NOW, 'beforePlay').verdict).toBe('full')
  })

  it('never holds up a play while ours is still playing (zapping)', () => {
    const snapshot = account({ fetchedAt: NOW - 60_000, activeCons: 2, maxConnections: 1 })
    expect(lineUsageVerdict(snapshot, [{ openedAt: NOW - 10_000, closedAt: null }], NOW, 'beforePlay').verdict).toBe('unknown')
  })

  it('still says full after a failure right after the viewer stopped one', () => {
    const fresh = account({ fetchedAt: NOW - 1_000 })
    const stopped = [{ openedAt: NOW - 120_000, closedAt: NOW - 60_000 }]
    expect(lineUsageVerdict(fresh, stopped, NOW, 'afterFailure').verdict).toBe('full')
  })
})

describe('lineStatusKind', () => {
  it('folds the panel status as the phones do', () => {
    expect(lineStatusKind('Active')).toBe('active')
    expect(lineStatusKind('')).toBe('active')
    expect(lineStatusKind(null)).toBe('active')
    expect(lineStatusKind(' Expired ')).toBe('expired')
    expect(lineStatusKind('Banned')).toBe('banned')
    expect(lineStatusKind('Disabled')).toBe('disabled')
    expect(lineStatusKind('Trial')).toBe('trial')
    expect(lineStatusKind('Paused')).toBe('other')
  })
})
