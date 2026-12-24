// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildTitleGroups } from '@/lib/titleGroups'
import { catalogueKey } from '@shared/catalogueKey'
import { TitleGroupsContext } from './useTitleGroups'
import { useProviderMovie } from './useProviderMovie'
import { useProviderSeries } from './useProviderSeries'
import type { CatalogueFact, TmdbItem, VodItem } from '@shared/types'

/* The pages of a provider's film and series: the name is in the provider's language, TMDB's number is in none. */

const title = (kind: VodItem['kind']): VodItem => ({ id: 5, kind, name: 'Örnek Yapım', cover: null, rating: null, group: 'Paket', country: null, audio: null, added: 0 })
const FILM = title('vod')
const SERIES = title('series')

const known = (tmdbId: number): CatalogueFact => ({ tmdbId, genres: [], year: null, budget: null, originalLanguage: null })
const english = (id: number): TmdbItem => ({ id, kind: 'movie', title: 'Sample Work', overview: '', poster: null, backdrop: null, year: '2024', rating: 7, genres: [] })

function stub(): { search: ReturnType<typeof vi.fn>; detail: ReturnType<typeof vi.fn>; seriesInfo: ReturnType<typeof vi.fn> } {
  const search = vi.fn(async (): Promise<TmdbItem[]> => [])
  const detail = vi.fn(async (_kind: string, id: number) => english(id))
  const seriesInfo = vi.fn(async () => ({ seasons: [] }))
  vi.stubGlobal('elembi', { tmdb: { search, detail }, iptv: { seriesInfo } })
  return { search, detail, seriesInfo }
}

/** Mounted with what is known of the titles at first; `learn` tells the page more while it is open. */
function mount<T>(hook: () => T, item: VodItem, fact: CatalogueFact | null) {
  let groups = buildTitleGroups([item], new Map(fact ? [[catalogueKey(item), fact]] : []))
  const view = renderHook(hook, {
    wrapper: ({ children }: { children: React.ReactNode }) => <TitleGroupsContext.Provider value={groups}>{children}</TitleGroupsContext.Provider>
  })
  const learn = async (found: CatalogueFact): Promise<void> => {
    groups = buildTitleGroups([item], new Map([[catalogueKey(item), found]]))
    await act(async () => view.rerender())
  }
  return { ...view, learn }
}

afterEach(() => vi.unstubAllGlobals())

describe('a provider title whose TMDB number is known', () => {
  it('dresses a film by that number, never by its name', async () => {
    const { search, detail } = stub()
    const { result } = mount(() => useProviderMovie(FILM, [FILM]), FILM, known(42))
    await waitFor(() => expect(result.current.data?.title).toBe('Sample Work'))
    expect(detail).toHaveBeenCalledExactlyOnceWith('movie', 42)
    expect(search).not.toHaveBeenCalled()
  })

  it('dresses a series by that number, never by its name', async () => {
    const { search, detail } = stub()
    const { result } = mount(() => useProviderSeries(SERIES), SERIES, known(43))
    await waitFor(() => expect(result.current.tmdb?.title).toBe('Sample Work'))
    expect(detail).toHaveBeenCalledExactlyOnceWith('tv', 43)
    expect(search).not.toHaveBeenCalled()
  })
})

describe('a number learnt while the page is open', () => {
  it('does not ask the provider for the episodes again', async () => {
    const { seriesInfo } = stub()
    const { result, learn } = mount(() => useProviderSeries(SERIES), SERIES, null)
    await waitFor(() => expect(result.current).toMatchObject({ isLoading: false, isMatching: false }))
    await learn(known(43))
    expect(seriesInfo).toHaveBeenCalledTimes(1)
  })
})

describe('a series whose episodes could not be read', () => {
  it('keeps its TMDB art, and asks the provider again only when told to', async () => {
    const { seriesInfo } = stub()
    seriesInfo.mockRejectedValueOnce(new Error('Sunucu yanıt vermiyor'))
    const { result } = mount(() => useProviderSeries(SERIES), SERIES, known(43))
    await waitFor(() => expect(result.current.error).toBe('Sunucu yanıt vermiyor'))
    expect(result.current.tmdb?.title).toBe('Sample Work')
    expect(result.current.isLoading).toBe(false)
    expect(seriesInfo).toHaveBeenCalledTimes(1)
    act(() => result.current.retry())
    await waitFor(() => expect(result.current).toMatchObject({ isLoading: false, error: null }))
    expect(seriesInfo).toHaveBeenCalledTimes(2)
  })
})

describe('a series opened from its TMDB page', () => {
  it('is not looked up again', async () => {
    const { search, detail } = stub()
    const { result } = mount(() => useProviderSeries(SERIES, SERIES, { ...english(43), kind: 'tv' }), SERIES, null)
    await waitFor(() => expect(result.current).toMatchObject({ isLoading: false, isMatching: false }))
    expect(result.current.tmdb?.id).toBe(43)
    expect(search).not.toHaveBeenCalled()
    expect(detail).not.toHaveBeenCalled()
  })
})

describe('an adult series', () => {
  it('is never sent to TMDB', async () => {
    const { search, detail } = stub()
    const { result } = mount(() => useProviderSeries({ ...SERIES, adult: true }), SERIES, known(43))
    await waitFor(() => expect(result.current).toMatchObject({ isLoading: false, isMatching: false }))
    expect(result.current.tmdb).toBeNull()
    expect(search).not.toHaveBeenCalled()
    expect(detail).not.toHaveBeenCalled()
  })
})
