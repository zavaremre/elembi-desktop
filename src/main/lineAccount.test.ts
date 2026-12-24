import { beforeEach, describe, expect, it } from 'vitest'
import { forgetLineAccount, lineAccount, lineUsage, noteAccountAnswer, noteOwnStream } from './lineAccount'

const NOW = 1_800_000_000_000
const FULL = { auth: 1, status: 'Active', exp_date: null, max_connections: '1', active_cons: '1' }

beforeEach(() => forgetLineAccount())

describe('lineAccount', () => {
  it('knows nothing before the panel answers', () => {
    expect(lineAccount()).toBeNull()
    expect(lineUsage('beforePlay', NOW).verdict).toBe('unknown')
  })

  it('keeps the time a cached answer first came, not each time it is handed out again', () => {
    noteAccountAnswer(FULL, false, NOW - 9 * 60_000)
    noteAccountAnswer(FULL, false, NOW)
    expect(lineAccount()?.fetchedAt).toBe(NOW - 9 * 60_000)
    expect(lineUsage('beforePlay', NOW + 2 * 60_000).verdict).toBe('unknown')
  })

  it('takes a new answer as new', () => {
    noteAccountAnswer(FULL, false, NOW - 9 * 60_000)
    noteAccountAnswer({ ...FULL, active_cons: '0' }, true, NOW)
    expect(lineAccount()).toMatchObject({ activeCons: 0, fetchedAt: NOW, afterStreamFailure: true })
  })

  it('does not count our own stream against us', () => {
    noteOwnStream(true, NOW - 60_000)
    noteAccountAnswer(FULL, false, NOW - 30_000)
    noteOwnStream(false, NOW - 20_000)
    expect(lineUsage('afterFailure', NOW)).toEqual({ verdict: 'free', others: 0, max: 1 })
  })

  it('says full when another device holds the line', () => {
    noteAccountAnswer(FULL, false, NOW - 1_000)
    expect(lineUsage('beforePlay', NOW)).toEqual({ verdict: 'full', others: 1, max: 1 })
  })

  it('stops asking once a stream has played, until the panel answers again', () => {
    noteAccountAnswer(FULL, false, NOW - 5 * 60_000)
    noteOwnStream(true, NOW - 4 * 60_000)
    noteOwnStream(false, NOW - 2 * 60_000)
    expect(lineUsage('beforePlay', NOW).verdict).toBe('unknown')
    noteAccountAnswer({ ...FULL }, false, NOW)
    expect(lineUsage('beforePlay', NOW).verdict).toBe('full')
  })

  it('opening a stream closes the one before it', () => {
    noteOwnStream(true, NOW - 100_000)
    noteOwnStream(true, NOW - 90_000)
    noteOwnStream(false, NOW - 80_000)
    noteAccountAnswer(FULL, false, NOW - 1_000)
    /* Both closed more than 30 s before the answer: the other device's connection. */
    expect(lineUsage('afterFailure', NOW).verdict).toBe('full')
  })

  it('forgets everything for another subscription', () => {
    noteAccountAnswer(FULL, false, NOW)
    forgetLineAccount()
    expect(lineAccount()).toBeNull()
  })
})
