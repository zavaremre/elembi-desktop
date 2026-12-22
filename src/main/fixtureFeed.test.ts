import { describe, expect, it } from 'vitest'

import { feedClock, feedReadAt, feedReadAts, fixtureReadAt, parseFeedFixtures, settleStaleFixtures, type FeedFixture } from './fixtureFeed'

const at = (hour: number, minute = 0): number => Date.UTC(2026, 11, 17, hour, minute)
const fixture = (id: string, start: number, clock: string | null, more: Partial<FeedFixture> = {}): FeedFixture => ({
  id,
  sport: 'football',
  home: [`${id} Home`],
  away: [`${id} Away`],
  homeLogo: null,
  awayLogo: null,
  start,
  state: 'in',
  clock,
  score: { home: '0', away: '0' },
  league: 'FA Cup',
  ...more
})

describe('a list the Worker has not refreshed', () => {
  // The 2026-12-17 case: read at 09:51 UTC, still "in" at 10:46 with the minute of 09:51.
  const readAt = at(9, 51)
  const settle = (list: FeedFixture[], now: number): FeedFixture[] => settleStaleFixtures(list, () => readAt, now)

  it('trusts a fresh list, minute and all', () => {
    const [game] = settle([fixture('a', at(8), "90'+6'")], at(10))
    expect(game).toMatchObject({ state: 'in', clock: "90'+6'" })
  })

  it('ends a game whose minute, moved on by the list’s age, is past the end of play', () => {
    const [stoppage, second] = settle([fixture('a', at(8), "90'+6'"), fixture('b', at(8, 30), "73'")], at(10, 46))
    expect(stoppage).toMatchObject({ state: 'post', clock: null })
    expect(second).toMatchObject({ state: 'post', clock: null })
  })

  it('keeps a game that may still be on as live, without the old minute', () => {
    const [game] = settle([fixture('a', at(9, 30), "18'")], at(10, 15))
    expect(game).toMatchObject({ state: 'in', clock: null })
  })

  it('lets extra time run longer than regular time', () => {
    const [game] = settle([fixture('a', at(7, 30), "105'")], at(10, 15))
    expect(game?.state).toBe('in')
  })

  it('ends any game of a sport past its longest length, and leaves tennis alone', () => {
    const [basket, tennis] = settle(
      [fixture('a', at(6), 'Q4', { sport: 'basketball' }), fixture('b', at(5), 'Set 3', { sport: 'tennis' })],
      at(10, 46)
    )
    expect(basket?.state).toBe('post')
    expect(tennis).toMatchObject({ state: 'in', clock: null })
  })
})

describe('where a game is', () => {
  const kickoff = at(17)
  const read = (clock: string | null, readAt: number, more: Partial<FeedFixture> = {}): FeedFixture => fixture('a', kickoff, clock, { readAt, ...more })

  it('is the feed’s minute, run on from when it was read', () => {
    expect(feedClock(read("30'", at(17, 32)), at(17, 32))).toEqual({ minute: 30, added: false })
    expect(feedClock(read("30'", at(17, 32)), at(17, 42))).toEqual({ minute: 40, added: false })
    expect(feedClock(read("97'", at(18, 50)), at(18, 55))).toEqual({ minute: 102, added: false })
  })

  it('is not told past the end of the half it was read in', () => {
    expect(feedClock(read("40'", at(17, 42)), at(17, 52))).toBeNull()
    expect(feedClock(read("80'", at(18, 40)), at(18, 55))).toBeNull()
  })

  it('is half-time or added time only while the reading is fresh', () => {
    expect(feedClock(read('HT', at(17, 50)), at(17, 54))).toBe('halftime')
    expect(feedClock(read('HT', at(17, 50)), at(17, 56))).toBeNull()
    expect(feedClock(read("45'+2'", at(17, 48)), at(17, 49))).toEqual({ minute: 45, added: true })
    expect(feedClock(read("90'", at(18, 50)), at(18, 51))).toEqual({ minute: 90, added: false })
    expect(feedClock(read("90'+6'", at(18, 55)), at(19, 5))).toBeNull()
  })

  it('is awaited when a list read well after its hour still has it not begun', () => {
    const pre = (readAt: number): FeedFixture => read(null, readAt, { state: 'pre', score: null })
    expect(feedClock(pre(at(17, 10)), at(17, 20))).toBe('awaited')
    // A few minutes' delay is every game's, and a list read before kick-off knows nothing of it.
    expect(feedClock(pre(at(17, 3)), at(17, 20))).toBeNull()
    expect(feedClock(pre(at(16, 55)), at(17, 5))).toBeNull()
    expect(feedClock(pre(at(17, 10)), at(17, 40))).toBeNull()
  })

  it('is not known without a clock, without the time it was read, for another sport or from an old list', () => {
    expect(feedClock(read(null, at(17, 30)), at(17, 31))).toBeNull()
    expect(feedClock(fixture('a', kickoff, "30'"), at(17, 31))).toBeNull()
    expect(feedClock(read('Q2 05:10', at(17, 30), { sport: 'basketball' }), at(17, 31))).toBeNull()
    expect(feedClock(read("50'", at(18, 5)), at(18, 30))).toBeNull()
    expect(feedClock(read('Delayed', at(17, 30)), at(17, 31))).toBeNull()
  })
})

describe('the feed’s answer', () => {
  it('reads when the list was read, and a competition’s country from a code or its flag', () => {
    const body = {
      readAt: at(9, 51),
      fixtures: [
        { id: 'a', sport: 'football', home: ['A'], away: ['B'], start: at(8), state: 'in', league: 'FA Cup', leagueFlag: 'https://media.api-sports.io/flags/th.svg' },
        { id: 'b', sport: 'football', home: ['C'], away: ['D'], start: at(8), state: 'pre', league: 'Süper Lig', leagueCountry: 'TR' },
        { id: 'c', sport: 'football', home: ['E'], away: ['F'], start: at(8), state: 'pre', league: 'UEFA', leagueFlag: 'http://x/flags/xx.svg' }
      ]
    }
    expect(feedReadAt(body)).toBe(at(9, 51))
    expect(feedReadAt({})).toBeNull()
    expect(parseFeedFixtures(body).map((item) => item.leagueCountry ?? null)).toEqual(['th', 'tr', null])
  })
})

describe('when each fixture was read', () => {
  it('takes the fixture’s own time, else its sport’s, else the list’s', () => {
    const body = {
      readAt: at(9, 51),
      readAts: { football: at(10), basketball: at(10, 40), nonsense: 'x' },
      fixtures: [
        { id: 'a', sport: 'basketball', home: ['A'], away: ['B'], start: at(10), state: 'in', clock: 'Q2', readAt: at(10, 44) },
        { id: 'b', sport: 'basketball', home: ['C'], away: ['D'], start: at(10), state: 'in', clock: 'Q2' },
        { id: 'c', sport: 'handball', home: ['E'], away: ['F'], start: at(10), state: 'in', clock: "20'" },
        { id: 'd', sport: 'football', home: ['G'], away: ['H'], start: at(8), state: 'pre', leagueCountry: 'GB', leagueRegion: 'GB-ENG' }
      ]
    }
    const readAts = feedReadAts(body)
    expect(readAts).toEqual({ football: at(10), basketball: at(10, 40) })
    const fixtures = parseFeedFixtures(body)
    expect(fixtures.map((item) => fixtureReadAt(item, readAts, feedReadAt(body)))).toEqual([at(10, 44), at(10, 40), at(9, 51), at(10)])
    expect(fixtures[3]).toMatchObject({ leagueCountry: 'gb', leagueRegion: 'gb-eng' })
    // At 10:50 basketball, read 6 and 10 minutes ago, keeps its quarter; handball, read with the list at 09:51, not.
    const settled = settleStaleFixtures(fixtures, (item) => fixtureReadAt(item, readAts, feedReadAt(body)), at(10, 50))
    expect(settled.map((item) => item.clock)).toEqual(['Q2', 'Q2', null, null])
  })

  it('ends a stale football game 135 minutes after kick-off, 170 in extra time', () => {
    const read = (): number => at(9, 25)
    const [regular, extra] = settleStaleFixtures([fixture('a', at(7, 30), null), fixture('b', at(7, 30), "105'")], read, at(9, 50))
    expect(regular?.state).toBe('post')
    expect(extra?.state).toBe('in')
  })
})
