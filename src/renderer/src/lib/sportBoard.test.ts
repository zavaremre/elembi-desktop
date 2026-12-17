import { describe, expect, it } from 'vitest'

import type { Match, UnplacedMatch } from '@shared/types'
import {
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

const unplaced = (id: string, home: string, start: number, more: Partial<UnplacedMatch> = {}): UnplacedMatch => ({
  id,
  sport: 'football',
  league: 'Premier League',
  leagueCountry: null,
  home,
  away: `${home} Away`,
  homeLogo: null,
  awayLogo: null,
  start,
  live: false,
  clock: null,
  score: null,
  broadcasters: [],
  ...more
})

describe('the Sport page board', () => {
  it('lists the provider’s matches and the games without a channel, what is over left out', () => {
    const entries = boardEntries(
      [match('Göztepe', at(11)), match('Over', at(6))],
      [unplaced('a', 'Arsenal', at(17), { broadcasters: ['Sky Sports Main Event'] })],
      at(12)
    )
    expect(entries.map((entry) => [entry.kind, entry.live])).toEqual([
      ['match', true],
      ['unplaced', false]
    ])
  })

  it('takes a game whose kick-off just passed for live, though the feed has not said so yet', () => {
    const [entry] = boardEntries([], [unplaced('a', 'Arsenal', at(17))], at(17, 5))
    expect(entry?.live).toBe(true)
    const [later] = boardEntries([], [unplaced('a', 'Arsenal', at(17))], at(19, 30))
    expect(later?.live).toBe(false)
  })

  it('never calls a replay live', () => {
    const [entry] = boardEntries([match('Tape', at(11), { tag: 'replay' })], [], at(12))
    expect(entry?.live).toBe(false)
  })

  it('filters by chip, sport and day', () => {
    const entries = boardEntries(
      [match('Göztepe', at(11)), match('Efes', at(20), { sport: 'basketball', league: 'BSL' })],
      [unplaced('a', 'Arsenal', at(17)), unplaced('b', 'Lyon', at(11, 30), { live: true })],
      at(12)
    )
    const homes = (list: BoardEntry[]): string[] => list.map((entry) => (entry.kind === 'match' ? entry.match.home : entry.item.home))
    expect(homes(filterEntries(entries, 'all', null, everyDay))).toEqual(['Göztepe', 'Efes', 'Arsenal', 'Lyon'])
    expect(homes(filterEntries(entries, 'provider', null, everyDay))).toEqual(['Göztepe', 'Efes'])
    expect(homes(filterEntries(entries, 'live', null, everyDay))).toEqual(['Göztepe', 'Lyon'])
    expect(homes(filterEntries(entries, 'all', 'basketball', everyDay))).toEqual(['Efes'])
    expect(homes(filterEntries(entries, 'all', null, (entry) => entry.start >= at(17)))).toEqual(['Efes', 'Arsenal'])
  })

  it('groups by kick-off and competition, in kick-off order, Turkey’s first, the playable games first', () => {
    const entries = boardEntries(
      Array.from({ length: 10 }, (_, index) => match(`Home${index}`, at(index * 2 + 1))).concat(match('Alanya', at(19))),
      [unplaced('a', 'Adana', at(19), { league: 'Süper Lig' }), unplaced('b', 'Arsenal', at(19))],
      at(0)
    )
    const groups = groupEntries(entries, collator)
    expect(groups.map((group) => [group.start, group.league, group.entries.length])).toEqual([
      ...Array.from({ length: 9 }, (_, index) => [at(index * 2 + 1), 'Süper Lig', 1]),
      [at(19), 'Süper Lig', 3],
      [at(19), 'Premier League', 1]
    ])
    const last = groups.at(-2)?.entries.map((entry) => `${entry.kind}:${entry.kind === 'match' ? entry.match.home : entry.item.home}`)
    expect(last).toEqual(['match:Alanya', 'match:Home9', 'unplaced:Adana'])
  })

  it('jumps to the first group on now, else the next to come', () => {
    const entries = boardEntries([match('Live', at(11)), match('Next', at(15))], [unplaced('a', 'Early', at(9), { live: false })], at(12))
    const items = flattenGroups(groupEntries(entries, collator))
    expect(items.map((item) => item.kind)).toEqual(['header', 'entry', 'header', 'entry', 'header', 'entry'])
    expect(nowItemIndex(items, at(12))).toBe(2)
    const upcoming = flattenGroups(groupEntries(boardEntries([match('Next', at(15))], [], at(12)), collator))
    expect(nowItemIndex(upcoming, at(12))).toBe(0)
    expect(nowItemIndex([], at(12))).toBe(-1)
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
      [match('Fenerbahçe', at(19)), match('Arsenal', at(19), { league: 'Premier League', leagueCountry: 'gb' })],
      [unplaced('a', 'Persib', at(19), { league: 'Liga 1', leagueCountry: 'id' }), unplaced('b', 'Roma', at(19), { league: 'UEFA Europa League' })],
      at(12)
    )
    expect(groupEntries(entries, collator).map((group) => group.league)).toEqual(['Süper Lig', 'UEFA Europa League', 'Premier League', 'Liga 1'])
  })
})
