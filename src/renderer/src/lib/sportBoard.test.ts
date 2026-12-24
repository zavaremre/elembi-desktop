import { describe, expect, it } from 'vitest'

import type { Match } from '@shared/types'
import {
  airedOf,
  boardColumns,
  boardEntries,
  boardSections,
  competitionRank,
  flattenSections,
  inBoardOrder,
  offsetsOf,
  posterState,
  visibleRange,
  type BoardSection
} from './sportBoard'

const at = (hour: number, minute = 0): number => Date.UTC(2026, 11, 17, hour, minute)
const collator = new Intl.Collator('tr')

const match = (home: string, start: number, more: Partial<Match> = {}): Match => ({
  channelId: 1,
  channelName: 'beIN SPORTS 1',
  channelLogo: null,
  league: 'Süper Lig',
  home,
  away: `${home} Away`,
  start,
  stop: start + 2 * 3600_000,
  live: false,
  clock: null,
  tag: 'scheduled',
  sport: 'football',
  ...more
})

describe('the Sport page board', () => {
  it('lists the provider’s matches, what is over left out', () => {
    const entries = boardEntries([match('Göztepe', at(11)), match('Over', at(6)), match('Later', at(17))], at(12))
    expect(entries.map((entry) => [entry.match.home, entry.live])).toEqual([
      ['Göztepe', true],
      ['Later', false]
    ])
  })

  it('never calls a replay live', () => {
    const [entry] = boardEntries([match('Tape', at(11), { tag: 'replay' })], at(12))
    expect(entry?.live).toBe(false)
  })

  it('says when a replay’s game aired, and whether on an earlier day', () => {
    const local = (day: number, hour: number, minute = 0): number => new Date(2026, 11, day, hour, minute).getTime()
    expect(airedOf(match('Tape', local(19, 9, 46), { tag: 'replay', airedAt: local(18, 22, 45) }))).toEqual({ at: local(18, 22, 45), earlierDay: true })
    expect(airedOf(match('Tape', local(19, 21), { tag: 'replay', airedAt: local(19, 16) }))).toEqual({ at: local(19, 16), earlierDay: false })
    expect(airedOf(match('Tape', local(19, 21), { tag: 'replay' }))).toBeNull()
    expect(airedOf(match('Tape', local(19, 21), { tag: 'replay', airedAt: local(19, 22) }))).toBeNull()
  })

  it('lays the cards five abreast from a 1800 window, four from 1440, three from 1200, two below', () => {
    expect([2560, 1920, 1800, 1799, 1440, 1439, 1280, 1200, 1152, 1100].map(boardColumns)).toEqual([5, 5, 5, 4, 4, 3, 3, 3, 2, 2])
  })
})

describe('the sections of the list', () => {
  const local = (hour: number, minute = 0): number => new Date(2026, 11, 17, hour, minute).getTime()
  const homes = (section: BoardSection | undefined): string[] => section?.entries.map((entry) => entry.match.home) ?? []
  const spans = (sections: BoardSection[]): string[] =>
    sections.map((section) => (section.kind === 'time' ? `${new Date(section.from).getHours()}-${new Date(section.to).getHours()}` : section.kind))

  it('puts the games on now first, then the rest by kick-off hour, a busy hour alone', () => {
    const entries = boardEntries(
      [
        match('Live', local(11), { league: 'Premier League', leagueCountry: 'gb' }),
        match('Derbi', local(11, 30)),
        ...['A', 'B', 'C', 'D'].map((home, index) => match(home, local(20, index * 15))),
        ...['E', 'F', 'G', 'H'].map((home) => match(home, local(21)))
      ],
      local(12)
    )
    const sections = boardSections(entries, local(12), collator, 4)
    expect(spans(sections)).toEqual(['live', '20-20', '21-21'])
    // On now: Turkey's first, then the rest.
    expect(homes(sections[0])).toEqual(['Derbi', 'Live'])
    expect(homes(sections[1])).toEqual(['A', 'B', 'C', 'D'])
  })

  it('runs quiet hours on under one heading until a line of cards is full, so no line holds one card and three gaps', () => {
    const entries = boardEntries(
      [match('A', local(13)), match('B', local(14, 30)), match('C', local(14, 45)), match('D', local(15, 45)), ...['E', 'F', 'G', 'H', 'I'].map((home) => match(home, local(19)))],
      local(12)
    )
    const sections = boardSections(entries, local(12), collator, 4)
    expect(spans(sections)).toEqual(['13-15', '19-19'])
    expect(sections[0]).toMatchObject({ from: local(13), to: local(15, 45) })
    expect(homes(sections[0])).toEqual(['A', 'B', 'C', 'D'])
    // Three columns: the fourth quiet game starts the next section, which runs on into the evening.
    expect(spans(boardSections(entries, local(12), collator, 3))).toEqual(['13-14', '15-19'])
    // The last section keeps what is left, however few.
    expect(spans(boardSections(boardEntries([match('Late', local(23))], local(12)), local(12), collator, 4))).toEqual(['23-23'])
  })

  it('orders an hour Turkey → Europe’s cups → big leagues → the rest, then by kick-off, competition and home side', () => {
    const entries = boardEntries(
      [
        match('Persib', local(19), { league: 'Liga 1', leagueCountry: 'id' }),
        match('Arsenal', local(19), { league: 'Premier League', leagueCountry: 'gb' }),
        match('Roma', local(19, 45), { league: 'UEFA Europa League' }),
        match('Fenerbahçe', local(19, 30)),
        match('Alanya', local(19, 30))
      ],
      local(12)
    )
    expect(homes(boardSections(entries, local(12), collator, 4)[0])).toEqual(['Alanya', 'Fenerbahçe', 'Roma', 'Arsenal', 'Persib'])
  })

  it('puts beIN SPORTS first among replays of one rank, on air or to come, but never a game itself', () => {
    const tape = (home: string, start: number, broadcast: 0 | 1 | 2, more: Partial<Match> = {}): Match =>
      match(home, start, { tag: 'replay', league: '', sport: 'other', broadcast, ...more })
    const replays = [
      tape('Abroad', local(11), 2),
      tape('Bein', local(11, 30), 0),
      tape('Later abroad', local(18), 2),
      tape('Later home', local(18, 10), 1),
      tape('Later bein', local(18, 30), 0),
      tape('Later cup', local(18, 45), 2, { league: 'UEFA Europa League', sport: 'football' })
    ]
    const [onAir, later] = boardSections(boardEntries(replays, local(12)), local(12), collator, 2)
    expect(homes(onAir)).toEqual(['Bein', 'Abroad'])
    expect(homes(later)).toEqual(['Later cup', 'Later bein', 'Later home', 'Later abroad'])

    const games = [match('First', local(18), { broadcast: 2 }), match('Second', local(18, 30), { broadcast: 0 })]
    expect(homes(boardSections(boardEntries(games, local(12)), local(12), collator, 2)[0])).toEqual(['First', 'Second'])
  })

  it('gives the sections’ games as one list, for a page that shows only the first of them', () => {
    const entries = boardEntries(
      [match('Persib', local(19), { league: 'Liga 1', leagueCountry: 'id' }), match('Late', local(22)), match('Alanya', local(19, 30)), match('Live', local(11))],
      local(12)
    )
    expect(inBoardOrder(entries, local(12), collator, 2).map((entry) => entry.match.home)).toEqual(['Live', 'Alanya', 'Persib', 'Late'])
  })

  it('lists the replays on air apart from those to come', () => {
    const entries = boardEntries(
      [match('Tape', local(11, 30), { tag: 'replay' }), match('Later', local(18), { tag: 'replay' })],
      local(12)
    )
    expect(spans(boardSections(entries, local(12), collator, 2))).toEqual(['onAir', '18-18'])
  })

  it('lays each section out as its heading and lines of cards', () => {
    const entries = boardEntries([match('Live', local(11)), ...['A', 'B', 'C', 'D', 'E'].map((home) => match(home, local(15)))], local(12))
    const items = flattenSections(boardSections(entries, local(12), collator, 4), 4)
    expect(items.map((item) => (item.kind === 'header' ? `[${item.section.kind}]` : item.entries.map((entry) => entry.match.home).join('+')))).toEqual([
      '[live]',
      'Live',
      '[time]',
      'A+B+C+D',
      'E'
    ])
  })
})

describe('a card', () => {
  it('says live with its clock, still to come, or a replay with when its game aired', () => {
    const [live, next] = boardEntries([match('Live', at(11), { clock: { minute: 67, added: false } }), match('Next', at(15))], at(12))
    expect(live && posterState(live)).toEqual({ kind: 'live', clock: { minute: 67, added: false } })
    expect(next && posterState(next)).toEqual({ kind: 'upcoming' })
    const [tape] = boardEntries([match('Tape', at(11), { tag: 'replay', airedAt: at(9) })], at(12))
    expect(tape && posterState(tape)).toEqual({ kind: 'recorded', tag: 'replay', aired: { at: at(9), earlierDay: false } })
  })
})

describe('the windowed list', () => {
  const offsets = offsetsOf([40, 80, 80, 40, 80])

  it('adds the heights up', () => {
    expect(offsets).toEqual([0, 40, 120, 200, 240, 320])
  })

  it('draws only the items that cross the band', () => {
    expect(visibleRange(offsets, 0, 100)).toEqual([0, 2])
    expect(visibleRange(offsets, 130, 210)).toEqual([2, 4])
    expect(visibleRange(offsets, 500, 900)).toEqual([5, 5])
    expect(visibleRange(offsets, -400, -10)).toEqual([0, 0])
    expect(visibleRange(offsetsOf([]), 0, 100)).toEqual([0, 0])
  })
})

describe('the order of a kick-off slot', () => {
  it('puts Turkey first, then Europe’s cups, then the big leagues, then the rest', () => {
    expect(competitionRank('Süper Lig', null)).toBe(0)
    expect(competitionRank('Trendyol 1. Lig', null)).toBe(0)
    expect(competitionRank('Super Lig', 'tr')).toBe(0)
    expect(competitionRank('UEFA Europa League', null)).toBe(1)
    expect(competitionRank('Champions League', 'world')).toBe(1)
    expect(competitionRank('AFC Champions League', null)).toBe(3)
    expect(competitionRank('La Liga', null)).toBe(2)
    expect(competitionRank('Premier League', 'gb')).toBe(2)
    expect(competitionRank('Premier League', 'gb-eng')).toBe(2)
    expect(competitionRank('Premier League', 'gb-wls')).toBe(3)
    expect(competitionRank('Premier League', null)).toBe(3)
    expect(competitionRank('Premier League', 'kz')).toBe(3)
    expect(competitionRank('FA Cup', 'th')).toBe(3)
    expect(competitionRank('Liga Nusantara', 'id')).toBe(3)
  })
})
