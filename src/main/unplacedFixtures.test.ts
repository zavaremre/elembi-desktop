import { describe, expect, it } from 'vitest'

/* Ported from the mobile app's unplacedFixtures.test.ts (8fc57aa). */

import type { FeedFixture } from './fixtureFeed'
import { matchFixtures } from './matchFixtures'
import { officialGuide, type ScheduleEntry } from './officialSchedule'
import { unplacedFixtures } from './unplacedFixtures'

const at = (hour: number, minute = 0) => Date.UTC(2026, 11, 19, hour, minute)
const fixture = (id: string, home: string, away: string, start: number): FeedFixture => ({
  id,
  sport: 'football',
  home: [home],
  away: [away],
  homeLogo: null,
  awayLogo: null,
  start,
  state: 'pre',
  clock: null,
  score: null,
  league: null
})
const listing = (channel: string, title: string, start: number, more: Partial<ScheduleEntry> = {}) => ({
  channel,
  start,
  stop: start + 105 * 60_000,
  title,
  description: '',
  ...more
})

describe('every game of the day', () => {
  it('lists a channel’s ten games of a day, all ten in kick-off order', () => {
    const teams = Array.from({ length: 10 }, (_, index) => [`Homeclub${index}`, `Awayclub${index}`])
    const schedule = teams.map(([home, away], index) =>
      listing('beIN SPORTS 3', `${home} - ${away}`, at(index * 2))
    )
    const fixtures = teams.map(([home, away], index) =>
      fixture(`f${index}`, home ?? '', away ?? '', at(index * 2))
    )
    const official = officialGuide(schedule, [
      { id: 3, name: 'TR: beIN SPORTS 3 HD', logo: null, group: 'Spor', epgId: null, country: 'TR' }
    ])
    const matches = matchFixtures(
      fixtures,
      official.channels,
      (id) => official.programmes.get(id) ?? [],
      at(0)
    )
    expect(matches.map((match) => match.home)).toEqual(teams.map(([home]) => home))
    expect(matches.every((match) => match.channelId === 3)).toBe(true)
    expect(unplacedFixtures(fixtures, matches, schedule, at(0), at(24))).toEqual([])
  })

  it('keeps the games the provider has no channel for, with the broadcasters the listings name', () => {
    const fixtures = [
      fixture('a', 'Arsenal', 'Chelsea', at(17)),
      fixture('b', 'Liverpool', 'Everton', at(15)),
      fixture('c', 'Lyon', 'Lens', at(20)),
      { ...fixture('d', 'Roma', 'Lazio', at(10)), state: 'post' as const }
    ]
    const schedule = [
      listing('Sky Sports Main Event', 'Arsenal v Chelsea', at(16, 45), { country: 'uk' }),
      listing('TNT Sports 1', 'Premier League: Arsenal - Chelsea', at(17)),
      listing('beIN SPORTS 3', 'Arsenal - Chelsea / Bant', at(17)),
      listing('S Sport', 'Lyon - Marseille', at(20))
    ]
    expect(
      unplacedFixtures(fixtures, [], schedule, at(0), at(24)).map((item) => [
        item.fixture.id,
        item.broadcasters
      ])
    ).toEqual([
      ['b', []],
      ['a', ['Sky Sports Main Event', 'TNT Sports 1']],
      ['c', []]
    ])
  })
})
