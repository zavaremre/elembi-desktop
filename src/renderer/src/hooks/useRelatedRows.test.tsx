// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildProviderIndex } from '@/lib/providerIndex'
import { EACH_ITS_OWN } from '@/lib/titleGroups'
import type { TmdbDetail, TmdbItem } from '@shared/types'
import { useRelatedRows } from './useRelatedRows'

/*
 * `npm run dev` reloads the window with a new page but keeps the main process it started with, whose title
 * answers lack the fields the related rows read (genreIds, keywordIds, companies, tvNetworks, creators). The page
 * must still open then, with fewer rows.
 */
beforeEach(() => {
  const empty = async (): Promise<TmdbItem[]> => []
  vi.stubGlobal('elembi', {
    tmdb: { collection: empty, directorFilms: empty, creatorSeries: empty, franchise: empty },
    store: { finished: async (): Promise<string[]> => [] }
  })
})

const old = (kind: 'movie' | 'tv'): TmdbDetail =>
  ({
    id: 1,
    kind,
    title: 'A Title',
    overview: '',
    poster: null,
    backdrop: null,
    year: '2010',
    rating: 7,
    genres: [],
    directors: [],
    collection: null,
    similar: [],
    recommendations: [{ id: 2, kind, title: 'Other', overview: '', poster: '/p.jpg', backdrop: null, year: '2011', rating: 7, genres: [] }]
  }) as unknown as TmdbDetail

describe('useRelatedRows with an answer from an older main process', () => {
  it.each(['movie', 'tv'] as const)('opens a %s page and keeps the rows it can build', (kind) => {
    const catalogue = { index: buildProviderIndex([]), pool: [], groups: EACH_ITS_OWN, facts: new Map() }
    const detail = old(kind)
    /* A new progress array each render, as a careless caller would pass: it must not ask again each time. */
    const { result } = renderHook(() => useRelatedRows(detail, null, catalogue, [], () => true))
    expect(result.current.map((row) => row.kind)).toEqual(['similar'])
  })
})
