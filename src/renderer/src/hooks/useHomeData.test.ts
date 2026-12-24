// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useHomeData } from './useHomeData'
import type { MediaKind, TmdbItem, VodItem } from '@shared/types'

const film = (id: number, title: string, year: number): TmdbItem => ({
  id,
  kind: 'movie',
  title,
  overview: `${title} overview`,
  poster: null,
  backdrop: `/backdrop-${id}.jpg`,
  year: String(year),
  rating: 7,
  genres: []
})

const vod = (id: number, name: string): VodItem => ({
  id,
  kind: 'vod',
  name,
  cover: `https://image.example/cover-${id}.jpg`,
  rating: null,
  group: 'Films',
  country: null,
  audio: null,
  added: 1_700_000_000 + id
})

const FILMS = [film(1, 'Oppenheimer', 2023), film(2, 'Wicked', 2024), film(3, 'Moana 2', 2024)]
const CATALOGUE = [vod(101, 'Oppenheimer (2023)'), vod(102, 'Wicked (2024)'), vod(103, 'Moana 2 (2024)')]

/**
 * The bridge the hook talks to, with TMDB's popular films (or none) and the provider's films. The panel side is
 * the catalogue only; nothing here may be asked for the hero but TMDB's detail and search.
 */
function stubBridge(popular: TmdbItem[]): { detail: ReturnType<typeof vi.fn>; search: ReturnType<typeof vi.fn> } {
  const none = async (): Promise<never[]> => []
  const detail = vi.fn(async (_kind: MediaKind, id: number) => {
    const item = FILMS.find((entry) => entry.id === id)
    return { ...item, logo: `/logo-${id}.png`, runtime: 120 }
  })
  const search = vi.fn(none)
  vi.stubGlobal('elembi', {
    tmdb: {
      trending: none,
      popularMovies: async (page: number) => (page === 1 ? popular : []),
      popularTv: none,
      genres: none,
      topRated: none,
      watchProviders: none,
      trendingPeople: none,
      detail,
      search
    },
    iptv: {
      channels: none,
      matches: none,
      matchCredits: none,
      vod: async () => CATALOGUE,
      series: none,
      status: async () => ({ ok: true }),
      nowNext: async () => null
    },
    teams: { keptBadges: async () => ({}), badges: async () => ({}) },
    art: { facts: async () => ({}), catalogue: async () => ({ isFull: true, facts: {}, state: 'off' }), onChanged: () => () => undefined },
    app: { refresh: async () => undefined }
  })
  return { detail, search }
}

/* Lets every stubbed answer settle and React apply it. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i += 1) await act(async () => {})
}

describe('useHomeData hero', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shows the popular films at once but asks TMDB for their logos only once Home is in sight', async () => {
    const { detail } = stubBridge(FILMS)
    const { result, rerender } = renderHook(({ active }) => useHomeData(false, active), { initialProps: { active: false } })
    await settle()

    expect(result.current.hero.data?.map((slide) => slide.title)).toEqual(['Oppenheimer', 'Wicked', 'Moana 2'])
    expect(result.current.hero.data?.every((slide) => !slide.logo)).toBe(true)
    expect(detail).not.toHaveBeenCalled()

    rerender({ active: true })
    await settle()
    expect(detail).toHaveBeenCalledTimes(3)
    expect(result.current.hero.data?.map((slide) => slide.logo)).toEqual(['/logo-1.png', '/logo-2.png', '/logo-3.png'])
  })

  it('does not ask again when Home goes out of sight and comes back, and keeps the logos meanwhile', async () => {
    const { detail } = stubBridge(FILMS)
    const { result, rerender } = renderHook(({ active }) => useHomeData(false, active), { initialProps: { active: true } })
    await settle()
    expect(detail).toHaveBeenCalledTimes(3)

    rerender({ active: false })
    await settle()
    expect(result.current.hero.data?.[0]?.logo).toBe('/logo-1.png')
    rerender({ active: true })
    await settle()
    expect(detail).toHaveBeenCalledTimes(3)
  })

  it('matches the provider’s newest films on TMDB, when none of the popular ones is there, only once Home is in sight', async () => {
    const { search } = stubBridge([])
    const { result, rerender } = renderHook(({ active }) => useHomeData(false, active), { initialProps: { active: false } })
    await settle()
    expect(search).not.toHaveBeenCalled()
    expect(result.current.hero.loading).toBe(true)

    rerender({ active: true })
    await settle()
    expect(search).toHaveBeenCalled()
    /* TMDB knows none of them here: the provider's own names and covers stand in, newest first. */
    expect(result.current.hero.data?.map((slide) => slide.title)).toEqual(['Moana 2', 'Wicked', 'Oppenheimer'])
  })
})
