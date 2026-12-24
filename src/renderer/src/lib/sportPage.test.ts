import { describe, expect, it } from 'vitest'
import { makeT } from '@shared/i18n'
import type { Match } from '@shared/types'
import { boardEntries, type BoardEntry } from './sportBoard'
import { featuredEntry, isAllEvening, isTomorrow, matchShareText, nextEntries, sportCounts, startsIn, startsText, todayReplays, viewEntries } from './sportPage'

const HOUR_MS = 3600_000
/** A time on the 17th, or [day] days after it, in the viewer's own time zone: the page goes by calendar days. */
const at = (hour: number, minute = 0, day = 0): number => new Date(2026, 11, 17 + day, hour, minute).getTime()
const NOW = at(19)

const match = (home: string, start: number, more: Partial<Match> = {}): Match => ({
  channelId: 1,
  channelName: 'beIN SPORTS 1',
  channelLogo: null,
  league: 'Süper Lig',
  home,
  away: `${home} Away`,
  start,
  stop: start + 2 * HOUR_MS,
  live: false,
  clock: null,
  tag: 'scheduled',
  sport: 'football',
  ...more
})

const homes = (entries: readonly BoardEntry[]): string[] => entries.map((entry) => entry.match.home)

describe('the large card', () => {
  const featured = (...matches: Match[]): string | undefined => featuredEntry(boardEntries(matches, NOW), NOW)?.match.home

  it('shows the live game the feed vouches for before any other', () => {
    expect(
      featured(
        match('Guessed', at(18)),
        match('Verified', at(18, 30), { verified: true, league: 'La Liga', leagueCountry: 'es' })
      )
    ).toBe('Verified')
  })

  it('prefers the competition that leads the lists among games it knows equally well', () => {
    expect(featured(match('Abroad', at(18), { league: 'La Liga', leagueCountry: 'es' }), match('Home', at(18, 30)))).toBe('Home')
  })

  it('puts a game still held up before its start after one being played', () => {
    expect(featured(match('Held up', at(18), { clock: 'awaited', verified: true }), match('Played', at(18, 30)))).toBe('Played')
    expect(featured(match('Held up', at(18), { clock: 'awaited' }), match('Later', at(20)))).toBe('Held up')
  })

  it('is the next game with none on now, and never a replay', () => {
    expect(featured(match('Tape', at(18), { tag: 'replay' }), match('Late', at(21)), match('Next', at(20)))).toBe('Next')
    expect(featured(match('Tape', at(18), { tag: 'replay' }), match('Tape later', at(20), { tag: 'highlights' }))).toBeUndefined()
  })
})

describe('the next games', () => {
  it('lists five by kick-off, over midnight, without the large card’s own and the replays', () => {
    const entries = boardEntries(
      [
        match('Live', at(18)),
        match('E', at(1, 0, 1)),
        match('A', at(20)),
        match('Tape', at(20), { tag: 'replay' }),
        match('B', at(20, 30)),
        match('C', at(21)),
        match('D', at(23)),
        match('F', at(20, 0, 1))
      ],
      NOW
    )
    expect(homes(nextEntries(entries, NOW, featuredEntry(entries, NOW)))).toEqual(['A', 'B', 'C', 'D', 'E'])
  })

  it('leaves out the game in the large card when that one is still to come', () => {
    const entries = boardEntries([match('First', at(20)), match('Second', at(21))], NOW)
    expect(homes(nextEntries(entries, NOW, featuredEntry(entries, NOW)))).toEqual(['Second'])
  })
})

describe('the views', () => {
  const entries = boardEntries(
    [
      match('Live', at(18)),
      match('Tape', at(18, 30), { tag: 'replay' }),
      match('Tonight', at(21)),
      match('Özet', at(9, 0, 1), { tag: 'highlights' }),
      match('Tomorrow', at(20, 0, 1)),
      match('Efes', at(20, 30, 1), { sport: 'basketball', league: 'BSL' }),
      match('Day after', at(1, 0, 2))
    ],
    NOW
  )

  it('keeps the replays out of the games of a day and all of them in their own', () => {
    expect(homes(viewEntries(entries, 'today', NOW))).toEqual(['Live', 'Tonight'])
    expect(homes(viewEntries(entries, 'tomorrow', NOW))).toEqual(['Tomorrow', 'Efes'])
    expect(homes(viewEntries(entries, 'replays', NOW))).toEqual(['Tape', 'Özet'])
  })

  it('takes for today’s replays the ones on now and those before midnight', () => {
    const tape = (home: string, start: number): Match => match(home, start, { tag: 'replay' })
    const tapes = boardEntries([tape('On', at(18, 30)), tape('Late', at(23, 59)), tape('Night', at(0, 0, 1))], NOW)
    expect(homes(todayReplays(tapes, NOW))).toEqual(['On', 'Late'])
  })

  it('counts a game that kicked off before midnight and still runs as today’s', () => {
    const late = boardEntries([match('Late', at(23, 30))], at(0, 30, 1))
    expect(homes(viewEntries(late, 'today', at(0, 30, 1)))).toEqual(['Late'])
  })

  it('counts each sport with games in the view, in the chips’ order, live ones apart', () => {
    expect(sportCounts(viewEntries(entries, 'tomorrow', NOW))).toEqual([
      { sport: 'football', count: 1, live: 0 },
      { sport: 'basketball', count: 1, live: 0 }
    ])
    expect(sportCounts(viewEntries(entries, 'today', NOW))).toEqual([{ sport: 'football', count: 2, live: 1 }])
  })

  it('calls the rest of the day the evening only when all of it is', () => {
    const rest = (...hours: number[]): BoardEntry[] => boardEntries(hours.map((hour) => match('A', at(hour))), at(12))
    expect(isAllEvening(rest(17, 23))).toBe(true)
    expect(isAllEvening(rest(16, 20))).toBe(false)
  })
})

describe('when a game starts', () => {
  it('is said in minutes under an hour, then in hours', () => {
    expect(startsIn(at(19, 18), NOW)).toEqual({ unit: 'minutes', count: 18 })
    expect(startsIn(NOW + 20_000, NOW)).toEqual({ unit: 'minutes', count: 1 })
    expect(startsIn(at(20), NOW)).toEqual({ unit: 'hours', count: 1 })
    expect(startsIn(at(21, 45), NOW)).toEqual({ unit: 'hours', count: 3 })
    expect(startsIn(at(20), at(8))).toEqual({ unit: 'hours', count: 12 })
  })

  it('is said by its day once it is on another one, unless that is a few hours away', () => {
    expect(startsIn(at(0, 30, 1), at(23))).toEqual({ unit: 'hours', count: 2 })
    expect(startsIn(at(20, 0, 1), NOW)).toEqual({ unit: 'day' })
  })

  it('reads as a short line in both languages', () => {
    const lines = (lang: 'tr' | 'en'): string[] => [at(19, 18), at(21, 45), at(20, 0, 1), at(20, 0, 3)].map((start) => startsText(start, NOW, makeT(lang)))
    expect(lines('tr').slice(0, 3)).toEqual(['18 dk sonra', '3 sa sonra', 'yarın'])
    expect(lines('tr')[3]).toMatch(/20/)
    expect(lines('en').slice(0, 3)).toEqual(['in 18 min', 'in 3 hr', 'tomorrow'])
  })

  it('knows tomorrow by the calendar', () => {
    expect(isTomorrow(at(0, 0, 1), NOW)).toBe(true)
    expect(isTomorrow(at(23, 59), NOW)).toBe(false)
    expect(isTomorrow(at(0, 0, 2), NOW)).toBe(false)
  })
})

it('shares a game with its teams, competition, time and channel', () => {
  expect(matchShareText(match('Göztepe', at(20)), 'Süper Lig', 'Bugün 20:00')).toBe('Göztepe – Göztepe Away\nSüper Lig\nBugün 20:00, beIN SPORTS 1')
})
