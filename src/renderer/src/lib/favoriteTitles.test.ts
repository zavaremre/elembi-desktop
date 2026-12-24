import { describe, expect, it } from 'vitest'
import { favoriteRow, isFavorite, oneRowPerTitle, rowsOf, savedKeys, type FavoriteTitle } from './favoriteTitles'
import { buildTitleGroups, type TitleGroups } from './titleGroups'
import type { CatalogueFact, Favorite, FavoriteKind, VodItem } from '@shared/types'

const entry = (id: number, name: string, kind: VodItem['kind'] = 'vod'): VodItem => ({
  id,
  kind,
  name,
  cover: null,
  rating: null,
  group: 'A',
  country: null,
  audio: null,
  added: id
})

const HARBOUR = entry(1, 'Harbour (2019)')
const HARBOUR_4K = entry(2, 'Harbour 4K (2019)')
const OTHER_HARBOUR = entry(3, 'Harbour (1974)')
const LIGHTHOUSE = entry(4, 'Deniz Feneri (2020)')
const HARBOUR_SERIES = entry(1, 'Harbour (2019)', 'series')
const POOL = [HARBOUR, HARBOUR_4K, OTHER_HARBOUR, LIGHTHOUSE, HARBOUR_SERIES]

const factOf = (tmdbId: number, year: number): CatalogueFact => ({ tmdbId, year, genres: [], budget: null, originalLanguage: null })
const unlinked = buildTitleGroups(POOL, new Map())
/* TMDB knows both harbours, and the series; the lighthouse it does not find under the provider's name. */
const linked = buildTitleGroups(
  POOL,
  new Map([
    ['vod-1', factOf(90, 2019)],
    ['vod-2', factOf(90, 2019)],
    ['vod-3', factOf(12, 1974)],
    ['series-1', factOf(90, 2019)]
  ])
)

const saved = (kind: FavoriteKind, id: number, over: Partial<Favorite> = {}): Favorite => ({
  key: `${kind}:${id}`,
  kind,
  id,
  title: `${kind} ${id}`,
  image: null,
  added: 1,
  ...over
})

const hasHeart = (title: FavoriteTitle, rows: Favorite[], groups: TitleGroups): boolean =>
  isFavorite(title, new Set(rows.flatMap((row) => savedKeys(row, groups))), groups)

describe('one heart per title', () => {
  it('shows a heart given on a TMDB card on every copy the provider has, and the other way round', () => {
    const onTmdb = [saved('tmdb-movie', 90)]
    expect(hasHeart(HARBOUR, onTmdb, linked)).toBe(true)
    expect(hasHeart(HARBOUR_4K, onTmdb, linked)).toBe(true)

    const onCopy = [saved('vod', 2)]
    expect(hasHeart(HARBOUR, onCopy, linked)).toBe(true)
    expect(hasHeart({ kind: 'tmdb-movie', id: 90 }, onCopy, linked)).toBe(true)
  })

  it('keeps apart another film of that name, and the series of that number', () => {
    const rows = [saved('tmdb-movie', 90)]
    expect(hasHeart(OTHER_HARBOUR, rows, linked)).toBe(false)
    expect(hasHeart({ kind: 'tmdb-movie', id: 12 }, rows, linked)).toBe(false)
    expect(hasHeart(HARBOUR_SERIES, rows, linked)).toBe(false)
    expect(hasHeart({ kind: 'tmdb-tv', id: 90 }, rows, linked)).toBe(false)
  })

  it('joins copies by name and year before TMDB has answered', () => {
    expect(hasHeart(HARBOUR_4K, [saved('vod', 1)], unlinked)).toBe(true)
    expect(hasHeart(OTHER_HARBOUR, [saved('vod', 1)], unlinked)).toBe(false)
  })

  it('keeps a channel to its own number', () => {
    const rows = [saved('live', 1)]
    expect(hasHeart({ kind: 'live', id: 1 }, rows, linked)).toBe(true)
    expect(hasHeart({ kind: 'live', id: 2 }, rows, linked)).toBe(false)
    expect(hasHeart(HARBOUR, rows, linked)).toBe(false)
  })
})

describe('a TMDB page that plays an entry TMDB was not found for', () => {
  const page = { kind: 'tmdb-movie', id: 55, entry: LIGHTHOUSE } as const

  it('shows the heart its entry was given', () => {
    expect(hasHeart(page, [saved('vod', 4)], linked)).toBe(true)
  })

  it('gives its entry the heart, by name and not by the number at this provider', () => {
    const row = favoriteRow({ ...page, title: 'The Lighthouse', image: null }, linked, 7)
    expect(row).toEqual({ key: 'tmdb-movie:55', kind: 'tmdb-movie', id: 55, title: 'The Lighthouse', image: null, added: 7, providerKey: linked.keyOf(LIGHTHOUSE) })
    expect(row.providerKey).not.toContain('4')
    expect(hasHeart(LIGHTHOUSE, [row], linked)).toBe(true)

    const elsewhere = entry(900, 'Deniz Feneri (2020)')
    expect(hasHeart(elsewhere, [row], buildTitleGroups([elsewhere], new Map()))).toBe(true)
  })

  it('leaves the entry alone when TMDB files it under another number', () => {
    const wrongMatch = { kind: 'tmdb-movie', id: 55, entry: HARBOUR } as const
    expect(hasHeart(wrongMatch, [saved('vod', 1)], linked)).toBe(false)
    expect(favoriteRow({ ...wrongMatch, title: 'x', image: null }, linked, 7).providerKey).toBeUndefined()
  })

  it('saves nothing about an entry the lists do not hold', () => {
    const gone = { kind: 'tmdb-movie', id: 55, entry: entry(77, 'Gone (2001)') } as const
    expect(favoriteRow({ ...gone, title: 'Gone', image: null }, linked, 7).providerKey).toBeUndefined()
  })
})

describe('the saved rows', () => {
  /* Saved while each place had a heart of its own. */
  const rows = [saved('vod', 2, { added: 5 }), saved('live', 1, { added: 4 }), saved('tmdb-movie', 90, { added: 3 }), saved('vod', 3, { added: 2 })]

  it('are listed once per title, by the newest', () => {
    expect(oneRowPerTitle(rows, linked).map((row) => row.key)).toEqual(['vod:2', 'live:1', 'vod:3'])
  })

  it('are listed as they are while nothing links them', () => {
    expect(oneRowPerTitle(rows, unlinked)).toEqual(rows)
  })

  it('are all found from any of the title\'s cards', () => {
    expect(rowsOf(HARBOUR, rows, linked).map((row) => row.key)).toEqual(['vod:2', 'tmdb-movie:90'])
    expect(rowsOf({ kind: 'tmdb-movie', id: 12 }, rows, linked).map((row) => row.key)).toEqual(['vod:3'])
  })
})
