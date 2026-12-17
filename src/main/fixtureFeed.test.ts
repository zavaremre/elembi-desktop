import { describe, expect, it } from 'vitest'

import { feedReadAt, parseFeedFixtures, settleStaleFixtures, type FeedFixture } from './fixtureFeed'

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
