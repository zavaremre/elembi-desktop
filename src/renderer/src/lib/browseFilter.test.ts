import { describe, expect, it } from 'vitest'
import {
  ADULT,
  budgetProgress,
  countryFacets,
  filmCost,
  genreFacets,
  genreNames,
  genreProgress,
  originCounts,
  originProgress,
  sortTitles,
  titleGenres,
  titleMeta,
  titleYear,
  type Category,
  type SortChoice
} from './browseFilter'
import type { FactsByTitle } from './catalogueFacts'
import { buildTitleGroups, EACH_ITS_OWN } from './titleGroups'
import type { CatalogueFact, Genre, VodItem } from '@shared/types'

const ACTION = 28
const COMEDY = 35
const DRAMA = 18
const TV_MOVIE = 10770
const TV_ACTION_ADVENTURE = 10759
const TV_KIDS = 10762
const collator = new Intl.Collator('tr-TR', { numeric: true })

const GENRES: Genre[] = [
  { id: ACTION, name: 'Aksiyon', kind: 'movie' },
  { id: DRAMA, name: 'Dram', kind: 'movie' },
  { id: COMEDY, name: 'Komedi', kind: 'movie' },
  { id: TV_MOVIE, name: 'TV film', kind: 'movie' },
  { id: DRAMA, name: 'Dram', kind: 'tv' },
  { id: TV_KIDS, name: 'Çocuklar', kind: 'tv' },
  { id: TV_ACTION_ADVENTURE, name: 'Aksiyon & Macera', kind: 'tv' }
]

const title = (id: number, patch: Partial<VodItem> = {}): VodItem => ({
  id,
  kind: 'vod',
  name: `Film ${id}`,
  cover: null,
  rating: null,
  group: 'Paket A',
  country: null,
  audio: null,
  added: id,
  ...patch
})

const facts = (entries: Record<string, Partial<CatalogueFact>>): FactsByTitle =>
  new Map(Object.entries(entries).map(([key, fact]) => [key, { tmdbId: null, genres: null, year: null, budget: null, originalLanguage: null, ...fact }]))

const ids = (titles: VodItem[]): number[] => titles.map((item) => item.id)

describe('genreFacets', () => {
  const titles = [title(1), title(2), title(3), title(4)]
  const known = facts({
    'vod-1': { genres: [COMEDY, DRAMA] },
    'vod-2': { genres: [DRAMA, TV_MOVIE] },
    'vod-3': { genres: [] },
    'vod-4': {}
  })
  const facets = (chosen: Category | null) =>
    genreFacets(titles, known, EACH_ITS_OWN, { kind: 'vod', names: genreNames(GENRES, 'vod'), chosen, collator })

  it('counts each genre once per title, in alphabetical order', () => {
    expect(facets(null)).toEqual([
      { value: DRAMA, label: 'Dram', count: 2 },
      { value: COMEDY, label: 'Komedi', count: 1 }
    ])
  })
  it('keeps the chosen genre when nothing is left in it', () => {
    expect(facets(ACTION).map(({ label, count }) => [label, count])).toEqual([
      ['Aksiyon', 0],
      ['Dram', 2],
      ['Komedi', 1]
    ])
  })
  it('counts a film’s copies once', () => {
    const copies = [title(1, { name: 'Örnek (2021)' }), title(2, { name: 'Örnek 4K (2021)' }), title(3, { name: 'Örnek (1984)' })]
    const known = facts({ 'vod-1': { tmdbId: 5, genres: [DRAMA] }, 'vod-2': { tmdbId: 5, genres: [DRAMA] }, 'vod-3': { tmdbId: 6, genres: [DRAMA] } })
    const listed = genreFacets(copies, known, buildTitleGroups(copies, known), { kind: 'vod', names: genreNames(GENRES, 'vod'), chosen: null, collator })
    expect(listed).toEqual([{ value: DRAMA, label: 'Dram', count: 2 }])
  })
  it('says nothing of the adult titles, which TMDB gives no genre', () => {
    expect(facets(ADULT)).toEqual(facets(null))
  })
  it('sorts by the interface language’s alphabet', () => {
    const series = [title(1, { kind: 'series' })]
    const known = facts({ 'series-1': { genres: [DRAMA, TV_KIDS, TV_ACTION_ADVENTURE] } })
    const listed = genreFacets(series, known, EACH_ITS_OWN, { kind: 'series', names: genreNames(GENRES, 'series'), chosen: null, collator })
    expect(listed.map(({ label }) => label)).toEqual(['Aksiyon & Macera', 'Çocuklar', 'Dram'])
  })
})

describe('titleGenres', () => {
  const series = title(1, { kind: 'series' })
  const known = facts({ 'series-1': { genres: [TV_ACTION_ADVENTURE] } })
  it('files a series under TMDB’s genres for series on the Series page', () => {
    expect(titleGenres(series, known, 'series')).toEqual([TV_ACTION_ADVENTURE])
  })
  it('files it under the films’ on a page of both, so that the two share a genre', () => {
    expect(titleGenres(series, known, 'both')).toContain(ACTION)
  })
  it('is empty for a title not looked up yet', () => {
    expect(titleGenres(title(2), known, 'vod')).toEqual([])
  })
})

describe('titleYear', () => {
  it('is the one TMDB gave', () => {
    expect(titleYear(title(1), facts({ 'vod-1': { year: 1994 } }), 2026)).toBe(1994)
  })
  it('drops a year no title can have', () => {
    expect(titleYear(title(1), facts({ 'vod-1': { year: 2099 } }), 2026)).toBeNull()
  })
  it('reads an adult title’s from its name, as TMDB is never asked about one', () => {
    expect(titleYear(title(1, { name: 'Örnek (2011)', adult: true }), facts({}), 2026)).toBe(2011)
  })
})

describe('originCounts', () => {
  it('goes by the language a title was made in, and leaves out what has none or is not looked up', () => {
    const titles = [title(1), title(2), title(3), title(4), title(5)]
    const known = facts({
      'vod-1': { originalLanguage: 'tr' },
      'vod-2': { originalLanguage: 'en' },
      'vod-3': { originalLanguage: 'fr' },
      'vod-4': { originalLanguage: '' },
      'vod-5': {}
    })
    expect(originCounts(titles, known, EACH_ITS_OWN)).toEqual({ domestic: 1, foreign: 2 })
  })
  it('counts a film’s copies once, and says 0 where there is none', () => {
    const copies = [title(1, { name: 'Örnek (2021)' }), title(2, { name: 'Örnek 4K (2021)' })]
    const known = facts({ 'vod-1': { tmdbId: 5, originalLanguage: 'tr' }, 'vod-2': { tmdbId: 5, originalLanguage: 'tr' } })
    expect(originCounts(copies, known, buildTitleGroups(copies, known))).toEqual({ domestic: 1, foreign: 0 })
  })
})

describe('countryFacets', () => {
  it('puts the busiest first and keeps the chosen one', () => {
    const titles = [title(1, { country: 'Türkiye' }), title(2, { country: 'Türkiye' }), title(3, { country: 'Fransa' }), title(4)]
    expect(countryFacets(titles, EACH_ITS_OWN, { chosen: 'İtalya', collator }).map(({ value, count }) => [value, count])).toEqual([
      ['Türkiye', 2],
      ['Fransa', 1],
      ['İtalya', 0]
    ])
  })
})

describe('countryFacets of a film with copies', () => {
  it('counts the film once in each country one of its copies is from', () => {
    const name = 'Örnek (2021)'
    const copies = [title(1, { name, country: 'Türkiye' }), title(2, { name, country: 'Türkiye' }), title(3, { name, country: 'Fransa' })]
    const listed = countryFacets(copies, buildTitleGroups(copies, new Map()), { chosen: null, collator })
    expect(listed.map(({ value, count }) => [value, count])).toEqual([
      ['Fransa', 1],
      ['Türkiye', 1]
    ])
  })
})

describe('sortTitles', () => {
  const sorted = (titles: VodItem[], sort: SortChoice, known: FactsByTitle = facts({})): number[] =>
    ids(sortTitles(titles, sort, { facts: known, collator }))

  it('lists the newest first with no order chosen, a title without a day last', () => {
    const titles = [title(1, { added: 20 }), title(2, { added: 0 }), title(3, { added: 30 })]
    expect(sorted(titles, null)).toEqual([3, 1, 2])
  })
  it('orders by the day a title was added, one without a day last both ways', () => {
    const titles = [title(1, { added: 20 }), title(2, { added: 0 }), title(3, { added: 30 })]
    expect(sorted(titles, { field: 'added', direction: 'desc' })).toEqual([3, 1, 2])
    expect(sorted(titles, { field: 'added', direction: 'asc' })).toEqual([1, 3, 2])
  })
  it('orders by score, unrated titles last both ways', () => {
    const titles = [title(1, { rating: null }), title(2, { rating: 6.1 }), title(3, { rating: 8.4 }), title(4, { rating: 0 })]
    expect(sorted(titles, { field: 'score', direction: 'desc' })).toEqual([3, 2, 4, 1])
    expect(sorted(titles, { field: 'score', direction: 'asc' })).toEqual([2, 3, 4, 1])
  })
  it('orders by the name the card shows, both ways', () => {
    const titles = [title(1, { name: 'Zirve (2001)' }), title(2, { name: 'Çınar (1999)' }), title(3, { name: 'Cadde (2010)' })]
    expect(sorted(titles, { field: 'name', direction: 'asc' })).toEqual([3, 2, 1])
    expect(sorted(titles, { field: 'name', direction: 'desc' })).toEqual([1, 2, 3])
  })
  it('orders by budget, a film with no figure last both ways', () => {
    const titles = [title(1), title(2), title(3), title(4)]
    const known = facts({ 'vod-1': { budget: 5_000 }, 'vod-2': { budget: 0 }, 'vod-3': { budget: 90_000 } })
    expect(sorted(titles, { field: 'budget', direction: 'desc' }, known)).toEqual([3, 1, 4, 2])
    expect(sorted(titles, { field: 'budget', direction: 'asc' }, known)).toEqual([1, 3, 4, 2])
  })
  it('takes a budget kept from before the floor as unknown', () => {
    const titles = [title(1), title(2), title(3)]
    const known = facts({ 'vod-1': { budget: 60_000 }, 'vod-2': { budget: 90 }, 'vod-3': { budget: 5_000 } })
    expect(sorted(titles, { field: 'budget', direction: 'asc' }, known)).toEqual([3, 1, 2])
    expect(sorted(titles, { field: 'budget', direction: 'desc' }, known)).toEqual([1, 3, 2])
  })
  it('puts the newest first among equals, whichever way the order runs', () => {
    const titles = [title(1, { rating: 7 }), title(2, { rating: 7 })]
    expect(sorted(titles, { field: 'score', direction: 'desc' })).toEqual([2, 1])
    expect(sorted(titles, { field: 'score', direction: 'asc' })).toEqual([2, 1])
  })
  it('leaves the list it was given as it was', () => {
    const titles = [title(1), title(2)]
    sorted(titles, { field: 'added', direction: 'desc' })
    expect(ids(titles)).toEqual([1, 2])
  })
})

it('tells a film nobody gives a budget for from one that was not asked about yet', () => {
  const known = facts({ 'vod-1': { budget: 60_000 }, 'vod-2': { budget: 0 }, 'vod-3': { budget: 90 }, 'vod-4': {} })
  expect([1, 2, 3, 4, 5].map((id) => filmCost(title(id), known))).toEqual([60_000, 'unknown', 'unknown', null, null])
  expect(filmCost(title(6, { adult: true }), known)).toBe('unknown')
})

describe('progress', () => {
  const titles = [title(1), title(2), title(3), title(4, { adult: true })]
  const known = facts({ 'vod-1': { genres: [DRAMA], budget: 0 }, 'vod-2': { genres: [] }, 'vod-3': {} })
  it('counts a title TMDB does not know as done, and an adult one not at all', () => {
    expect(genreProgress(titles, known)).toEqual({ known: 2, total: 3 })
  })
  it('counts a title whose language TMDB does not give as looked up', () => {
    const languages = facts({ 'vod-1': { originalLanguage: 'tr' }, 'vod-2': { originalLanguage: '' }, 'vod-3': {} })
    expect(originProgress(titles, languages)).toEqual({ known: 2, total: 3 })
  })
  it('counts a film without a figure as asked for', () => {
    expect(budgetProgress(titles, known)).toEqual({ known: 1, total: 3 })
  })
})

it('writes what is known of a title under its poster', () => {
  expect(titleMeta(2019, 'Dram')).toBe('2019 · Dram')
  expect(titleMeta(2019, undefined)).toBe('2019')
  expect(titleMeta(null, 'Dram')).toBe('Dram')
  expect(titleMeta(null, undefined)).toBeNull()
})
