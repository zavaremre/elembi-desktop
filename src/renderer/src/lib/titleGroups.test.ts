import { describe, expect, it } from 'vitest'
import { EACH_ITS_OWN, buildTitleGroups, onePerTitle, tmdbKey } from './titleGroups'
import type { CatalogueFact, VodItem } from '@shared/types'

const entry = (id: number, name: string, over: Partial<VodItem> = {}): VodItem => ({
  id,
  kind: 'vod',
  name,
  cover: null,
  rating: null,
  group: 'A',
  country: null,
  audio: null,
  added: id,
  ...over
})

const factsOf = (entries: Record<string, Pick<CatalogueFact, 'tmdbId' | 'year'>>): Map<string, CatalogueFact> =>
  new Map(Object.entries(entries).map(([key, fact]) => [key, { genres: [], budget: null, originalLanguage: null, ...fact }]))

/** The groups as lists of ids, whatever the pool's order. */
function titlesOf(pool: VodItem[], facts: Map<string, CatalogueFact> = new Map()): number[][] {
  const groups = buildTitleGroups(pool, facts)
  const titles = new Map<string, number[]>()
  for (const item of pool) titles.set(groups.keyOf(item), [...(titles.get(groups.keyOf(item)) ?? []), item.id])
  return [...titles.values()].map((ids) => ids.sort((a, b) => a - b)).sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0))
}

describe('buildTitleGroups by TMDB number', () => {
  it('joins copies that TMDB files under one number, whatever they are called', () => {
    const pool = [entry(1, 'The Quiet Harbour (2019)'), entry(2, 'Sessiz Liman 4K (2019)'), entry(3, 'Sessiz Liman')]
    const facts = factsOf({ 'vod-1': { tmdbId: 90, year: 2019 }, 'vod-2': { tmdbId: 90, year: 2019 }, 'vod-3': { tmdbId: 90, year: 2019 } })
    expect(titlesOf(pool, facts)).toEqual([[1, 2, 3]])
  })

  it('keeps films of one name and one year apart when TMDB numbers them apart', () => {
    const pool = [entry(1, 'Harbour (2019)'), entry(2, 'Harbour (2019)')]
    const facts = factsOf({ 'vod-1': { tmdbId: 90, year: 2019 }, 'vod-2': { tmdbId: 91, year: 2019 } })
    expect(titlesOf(pool, facts)).toEqual([[1], [2]])
  })

  it('never joins a film to a series of the same number or name', () => {
    const pool = [entry(1, 'Harbour (2019)'), entry(1, 'Harbour (2019)', { kind: 'series' })]
    const facts = factsOf({ 'vod-1': { tmdbId: 90, year: 2019 }, 'series-1': { tmdbId: 90, year: 2019 } })
    const groups = buildTitleGroups(pool, facts)
    expect(new Set(pool.map(groups.keyOf)).size).toBe(2)
  })
})

describe('buildTitleGroups by name', () => {
  it('joins copies of one name and year before TMDB has answered', () => {
    expect(titlesOf([entry(1, 'Harbour (2019)'), entry(2, 'Harbour 4K (2019)'), entry(3, 'HARBOUR (2019) TR DUBLAJ')])).toEqual([[1, 2, 3]])
  })

  it('keeps a remake apart by its year', () => {
    expect(titlesOf([entry(1, 'Harbour (1974)'), entry(2, 'Harbour (2019)')])).toEqual([[1], [2]])
  })

  it('adds a copy TMDB has not been asked about to the title of its name and year', () => {
    const pool = [entry(1, 'Harbour (2019)'), entry(2, 'Harbour 4K (2019)'), entry(3, 'Harbour (1974)')]
    expect(titlesOf(pool, factsOf({ 'vod-1': { tmdbId: 90, year: 2019 } }))).toEqual([[1, 2], [3]])
  })

  it("takes the provider's year as well as TMDB's, which are often one apart", () => {
    const pool = [entry(1, 'Harbour (2019)'), entry(2, 'Harbour 4K (2019)'), entry(3, 'Harbour (2020)')]
    expect(titlesOf(pool, factsOf({ 'vod-1': { tmdbId: 90, year: 2020 } }))).toEqual([[1, 2, 3]])
  })

  it('leaves a copy alone when two films share its name and its year', () => {
    const pool = [entry(1, 'Harbour (2019)'), entry(2, 'Harbour (2019)'), entry(3, 'Harbour 4K (2019)')]
    const facts = factsOf({ 'vod-1': { tmdbId: 90, year: 2019 }, 'vod-2': { tmdbId: 91, year: 2019 } })
    expect(titlesOf(pool, facts)).toEqual([[1], [2], [3]])
  })

  it('adds an entry without a year to the only title of its name', () => {
    expect(titlesOf([entry(1, 'Harbour'), entry(2, 'Harbour (2019)'), entry(3, 'Harbour 4K')])).toEqual([[1, 2, 3]])
  })

  it('does not guess which of two films an entry without a year is', () => {
    expect(titlesOf([entry(1, 'Harbour'), entry(2, 'Harbour (1974)'), entry(3, 'Harbour (2019)')])).toEqual([[1], [2], [3]])
  })

  it('never joins an adult entry to an ordinary one', () => {
    expect(titlesOf([entry(1, 'Harbour (2019)'), entry(2, 'Harbour (2019)', { adult: true })])).toEqual([[1], [2]])
  })

  it('makes the same titles whichever order the entries come in', () => {
    const pool = [entry(1, 'Harbour'), entry(2, 'Harbour 4K (2019)'), entry(3, 'Harbour (2019)'), entry(4, 'Tide'), entry(5, 'Tide (1974)'), entry(6, 'Tide (2001)')]
    const facts = factsOf({ 'vod-3': { tmdbId: 90, year: 2019 } })
    const expected = [[1, 2, 3], [4], [5], [6]]
    expect(titlesOf(pool, facts)).toEqual(expected)
    expect(titlesOf([...pool].reverse(), facts)).toEqual(expected)
  })
})

describe('TitleGroups', () => {
  const pool = [entry(1, 'Harbour (2019)'), entry(2, 'Harbour 4K (2019)'), entry(3, 'Tide (2001)')]
  const groups = buildTitleGroups(pool, factsOf({ 'vod-1': { tmdbId: 90, year: 2019 } }))

  it("gives a title's copies, the asked one first", () => {
    expect(groups.copies(entry(2, 'Harbour 4K (2019)')).map((item) => item.id)).toEqual([2, 1])
    expect(groups.copies(entry(3, 'Tide (2001)')).map((item) => item.id)).toEqual([3])
  })

  it('knows a title by its TMDB number, copies not looked up among them', () => {
    expect(groups.ofKey(tmdbKey('vod', 90)).map((item) => item.id)).toEqual([1, 2])
    expect(groups.ofKey(tmdbKey('series', 90))).toEqual([])
    expect(groups.tmdbIdOf(entry(2, 'Harbour 4K (2019)'))).toBe(90)
    expect(groups.tmdbIdOf(entry(3, 'Tide (2001)'))).toBeNull()
  })

  it('takes an entry that is not in the catalogue for a title of its own', () => {
    const gone = entry(77, 'Harbour (2019)')
    expect(groups.keyOf(gone)).toBe('vod-77')
    expect(groups.copies(gone)).toEqual([gone])
    expect(EACH_ITS_OWN.copies(gone)).toEqual([gone])
  })

  it('leaves one entry per title, the first in the order given', () => {
    const list = [entry(3, 'Tide (2001)'), entry(2, 'Harbour 4K (2019)'), entry(1, 'Harbour (2019)')]
    expect(onePerTitle(list, groups).map((item) => item.id)).toEqual([3, 2])
    expect(onePerTitle(list, groups, 1).map((item) => item.id)).toEqual([3])
    expect(onePerTitle(list, groups, 0)).toEqual([])
  })
})
