import { describe, expect, it } from 'vitest'
import { changedSearches, isSearchHistoryEntry, normalizeForSearch, rememberSearch } from './searchHistory'
import type { SearchHistoryEntry } from './types'

/** Searches made one second apart, the last one newest. */
const entries = (...queries: string[]): SearchHistoryEntry[] =>
  queries.reduce<SearchHistoryEntry[]>((list, query, index) => rememberSearch(list, query, index * 1000), [])
const queries = (rows: SearchHistoryEntry[]): string[] => rows.map((row) => row.query)

describe('rememberSearch', () => {
  it('puts the latest search first', () => {
    expect(queries(rememberSearch(entries('göl', 'deniz'), 'oda', 2000))).toEqual(['oda', 'deniz', 'göl'])
  })

  it('moves a repeated search up, however it was written', () => {
    expect(rememberSearch(entries('şahin', 'deniz'), '  SAHIN ', 2000)).toEqual([
      { query: 'SAHIN', at: 2000 },
      { query: 'deniz', at: 1000 }
    ])
  })

  it('keeps the last ten', () => {
    const list = entries(...Array.from({ length: 12 }, (_, index) => `film ${index + 1}`))
    expect(list).toHaveLength(10)
    expect(list[0].query).toBe('film 12')
    expect(list[9].query).toBe('film 3')
  })

  it('ignores a search with no letters or digits', () => {
    const before = entries('göl')
    expect(rememberSearch(before, '  ', 2000)).toEqual(before)
    expect(rememberSearch(before, '?!', 2000)).toEqual(before)
  })
})

describe('changedSearches', () => {
  it('takes one out by its words, and all of them at once', () => {
    const list = entries('göl', 'İstanbul', 'oda')
    expect(queries(changedSearches(list, { remove: ['istanbul'], add: [] }))).toEqual(['oda', 'göl'])
    expect(changedSearches(list, { remove: queries(list), add: [] })).toEqual([])
  })

  it('puts cleared searches back where they were, without taking one made since from its place', () => {
    const cleared = entries('göl', 'deniz', 'oda')
    const since = rememberSearch([], 'GÖL', 9000)
    expect(changedSearches(since, { remove: [], add: cleared })).toEqual([
      { query: 'GÖL', at: 9000 },
      { query: 'oda', at: 2000 },
      { query: 'deniz', at: 1000 }
    ])
  })
})

describe('normalizeForSearch', () => {
  it('reads Turkish letters, accents and marks as one spelling', () => {
    expect(normalizeForSearch('  IŞIK—Kapısı! ')).toBe('isik kapisi')
    expect(normalizeForSearch('Café')).toBe('cafe')
  })
})

describe('isSearchHistoryEntry', () => {
  it('takes a query with its time and nothing else', () => {
    expect(isSearchHistoryEntry({ query: 'göl', at: 5 })).toBe(true)
    for (const row of [null, 'göl', { query: ' ', at: 5 }, { query: 'göl' }, { query: 'göl', at: NaN }]) {
      expect(isSearchHistoryEntry(row)).toBe(false)
    }
  })
})
