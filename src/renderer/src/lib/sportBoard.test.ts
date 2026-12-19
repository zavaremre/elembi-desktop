import { describe, expect, it } from 'vitest'

import type { Match } from '@shared/types'
import {
  airedOf,
  boardEntries,
  competitionRank,
  filterEntries,
  flattenGroups,
  groupEntries,
  nowItemIndex,
  offsetsOf,
  visibleRange,
  type BoardEntry
} from './sportBoard'

const at = (hour: number, minute = 0): number => Date.UTC(2026, 11, 17, hour, minute)
const collator = new Intl.Collator('tr')
const everyDay = (): boolean => true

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

  it('keeps the replays out of the day’s games and lists them in their own view', () => {
    const entries = boardEntries(
      [
        match('Göztepe', at(11)),
        match('Tape', at(11, 30), { tag: 'replay' }),
        match('Özet', at(14), { tag: 'highlights' }),
        match('Arsenal', at(17))
      ],
      at(12)
    )
    const homes = (list: BoardEntry[]): string[] => list.map((entry) => entry.match.home)
    expect(homes(filterEntries(entries, 'all', null, everyDay))).toEqual(['Göztepe', 'Arsenal'])
    expect(homes(filterEntries(entries, 'live', null, everyDay))).toEqual(['Göztepe'])
    expect(homes(filterEntries(entries, 'replays', null, everyDay))).toEqual(['Tape', 'Özet'])
  })

  it('says when a replay’s game aired, and whether on an earlier day', () => {
    const local = (day: number, hour: number, minute = 0): number => new Date(2026, 11, day, hour, minute).getTime()
    expect(airedOf(match('Tape', local(19, 9, 46), { tag: 'replay', airedAt: local(18, 22, 45) }))).toEqual({ at: local(18, 22, 45), earlierDay: true })
    expect(airedOf(match('Tape', local(19, 21), { tag: 'replay', airedAt: local(19, 16) }))).toEqual({ at: local(19, 16), earlierDay: false })
    expect(airedOf(match('Tape', local(19, 21), { tag: 'replay' }))).toBeNull()
    expect(airedOf(match('Tape', local(19, 21), { tag: 'replay', airedAt: local(19, 22) }))).toBeNull()
  })

  it('filters by chip, sport and day', () => {
    const entries = boardEntries(
      [match('Göztepe', at(11)), match('Efes', at(20), { sport: 'basketball', league: 'BSL' }), match('Arsenal', at(17))],
      at(12)
    )
    const homes = (list: BoardEntry[]): string[] => list.map((entry) => entry.match.home)
    expect(homes(filterEntries(entries, 'all', null, everyDay))).toEqual(['Göztepe', 'Efes', 'Arsenal'])
    expect(homes(filterEntries(entries, 'live', null, everyDay))).toEqual(['Göztepe'])
    expect(homes(filterEntries(entries, 'all', 'basketball', everyDay))).toEqual(['Efes'])
    expect(homes(filterEntries(entries, 'all', null, (entry) => entry.start >= at(17)))).toEqual(['Efes', 'Arsenal'])
  })

  it('lists a channel’s ten games in kick-off order, a slot by competition, Turkey’s first', () => {
    const entries = boardEntries(
      Array.from({ length: 10 }, (_, index) => match(`Home${index}`, at(index * 2 + 1)))
        .concat(match('Alanya', at(19)))
        .concat(match('Arsenal', at(19), { league: 'Premier League' })),
      at(0)
    )
    const groups = groupEntries(entries, collator)
    expect(groups.map((group) => [group.start, group.league, group.entries.length])).toEqual([
      ...Array.from({ length: 9 }, (_, index) => [at(index * 2 + 1), 'Süper Lig', 1]),
      [at(19), 'Süper Lig', 2],
      [at(19), 'Premier League', 1]
    ])
    expect(groups.at(-2)?.entries.map((entry) => entry.match.home)).toEqual(['Alanya', 'Home9'])
  })

  it('jumps to the first group on now, else the next to come', () => {
    const entries = boardEntries([match('Live', at(11)), match('Next', at(15)), match('Early', at(10, 30))], at(12))
    const items = flattenGroups(groupEntries(entries, collator))
    expect(items.map((item) => item.kind)).toEqual(['header', 'entry', 'header', 'entry', 'header', 'entry'])
    expect(nowItemIndex(items, at(12))).toBe(0)
    const upcoming = flattenGroups(groupEntries(boardEntries([match('Next', at(15))], at(12)), collator))
    expect(nowItemIndex(upcoming, at(12))).toBe(0)
    expect(nowItemIndex([], at(12))).toBe(-1)
  })

  it('lays a kick-off\'s games two abreast across its competitions, under one heading for the hour', () => {
    const entries = boardEntries(
      [match('A', at(15)), match('B', at(15)), match('C', at(15), { league: 'Premier League' }), match('Later', at(17))],
      at(12)
    )
    const items = flattenGroups(groupEntries(entries, collator), 2)
    expect(items.map((item) => (item.kind === 'header' ? `header${item.byTime ? ' by time' : ''}` : item.entries.map((entry) => entry.match.home).join('+')))).toEqual([
      'header by time',
      'A+B',
      'C',
      'header by time',
      'Later'
    ])
    expect(flattenGroups(groupEntries(entries, collator)).filter((item) => item.kind === 'header')).toHaveLength(3)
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

  it('keeps every game, the slot’s competitions in that order', () => {
    const entries = boardEntries(
      [
        match('Persib', at(19), { league: 'Liga 1', leagueCountry: 'id' }),
        match('Arsenal', at(19), { league: 'Premier League', leagueCountry: 'gb' }),
        match('Roma', at(19), { league: 'UEFA Europa League' }),
        match('Fenerbahçe', at(19))
      ],
      at(12)
    )
    expect(groupEntries(entries, collator).map((group) => group.league)).toEqual(['Süper Lig', 'UEFA Europa League', 'Premier League', 'Liga 1'])
  })
})
