// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildProviderIndex } from '@/lib/providerIndex'
import { EACH_ITS_OWN } from '@/lib/titleGroups'
import type { TmdbDetail, TmdbItem, VodItem } from '@shared/types'
import { TITLE_LIST_RETRY } from './useAsync'
import { useRelatedRows, type RelatedRows } from './useRelatedRows'

const NOTHING_SEEN: ReadonlySet<string> = new Set()
const catalogue = { index: buildProviderIndex([]), pool: [], groups: EACH_ITS_OWN, facts: new Map() }

/*
 * `npm run dev` reloads the window with a new page but keeps the main process it started with, whose title
 * answers lack the fields the related rows read (genreIds, keywordIds, companies, tvNetworks, creators). The page
 * must still open then, with fewer rows.
 */
beforeEach(() => {
  const empty = async (): Promise<TmdbItem[]> => []
  vi.stubGlobal('elembi', {
    tmdb: { collection: empty, directorFilms: empty, creatorSeries: empty, franchise: empty }
  })
})

afterEach(() => vi.useRealTimers())

/* Lets the lists' promises settle and React apply what they set. */
const settle = (): Promise<void> => act(async () => {})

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
  it.each(['movie', 'tv'] as const)('opens a %s page and keeps the rows it can build', async (kind) => {
    const detail = old(kind)
    /* A new progress array each render, as a careless caller would pass: it must not ask again each time. */
    const { result } = renderHook(() => useRelatedRows(detail, null, catalogue, [], () => true, NOTHING_SEEN))
    await settle()
    expect(result.current.rows.map((row) => row.kind)).toEqual(['similar'])
  })
})

describe('useRelatedRows while TMDB answers', () => {
  const film = (id: number): TmdbItem => ({ ...(old('movie') as unknown as TmdbItem), id, title: `Film ${id}`, poster: `/${id}.jpg` })
  const directed = { ...old('movie'), directors: [{ id: 525, name: 'A Director', job: 'Director' }] } as unknown as TmdbDetail
  const open = (): { current: RelatedRows } =>
    renderHook(() => useRelatedRows(directed, null, catalogue, [], () => true, NOTHING_SEEN)).result

  it('says the lists are read, then shows every row at once', async () => {
    window.elembi.tmdb.directorFilms = async () => [film(10)]
    const rows = open()
    expect(rows.current).toEqual({ rows: [], seriesFilm: null, isLoading: true })
    await settle()
    expect(rows.current.isLoading).toBe(false)
    expect(rows.current.rows.map((row) => row.kind)).toEqual(['person', 'similar'])
  })

  it('brings the director’s row back when TMDB refused it at first, without the placeholder returning', async () => {
    vi.useFakeTimers()
    let answer: (films: TmdbItem[]) => void = () => {}
    window.elembi.tmdb.directorFilms = vi
      .fn<() => Promise<TmdbItem[]>>()
      .mockRejectedValueOnce(new Error('429'))
      .mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const rows = open()
    await settle()
    expect(rows.current.rows.map((row) => row.kind)).toEqual(['similar'])

    await act(async () => vi.advanceTimersByTime(TITLE_LIST_RETRY.retryAfterMs ?? 0))
    expect(window.elembi.tmdb.directorFilms).toHaveBeenCalledTimes(2)
    expect(rows.current.isLoading).toBe(false)
    expect(rows.current.rows.map((row) => row.kind)).toEqual(['similar'])

    await act(async () => answer([film(10)]))
    expect(rows.current.rows.map((row) => row.kind)).toEqual(['person', 'similar'])
  })
})

describe('useRelatedRows with a film the provider files twice under names only TMDB joins', () => {
  const entry = (id: number, name: string): VodItem => ({
    id,
    kind: 'vod',
    name,
    cover: null,
    rating: 7,
    group: 'Dram',
    country: null,
    audio: null,
    added: 0
  })

  it('does not call its other entry a similar film', async () => {
    const [own, namesake, other] = [entry(1, 'Another Name (2010)'), entry(2, 'A Title (2010)'), entry(3, 'Third (2010)')]
    const pool = [own, namesake, other]
    const { result } = renderHook(() =>
      useRelatedRows(old('movie'), own, { ...catalogue, index: buildProviderIndex(pool), pool }, [], () => false, NOTHING_SEEN)
    )
    await settle()
    const [similar] = result.current.rows
    expect(similar?.cards.map((card) => card.item.id)).toEqual([3])
  })
})
