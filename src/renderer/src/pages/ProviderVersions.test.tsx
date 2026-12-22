// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TitleGroupsContext } from '@/hooks/useTitleGroups'
import { LanguageProvider } from '@/i18n'
import { buildProviderIndex } from '@/lib/providerIndex'
import { buildTitleGroups } from '@/lib/titleGroups'
import type { Favorites } from '@/hooks/useFavorites'
import type { Progress, VodItem } from '@shared/types'
import { ProviderMoviePage } from './ProviderMoviePage'
import { ProviderSeriesPage } from './ProviderSeriesPage'

/* The lists show one card for a title's copies, so its page must lead to every one of them. */

const entry = (id: number, kind: VodItem['kind'], name: string, group: string): VodItem => ({
  id,
  kind,
  name,
  cover: null,
  rating: null,
  group,
  country: null,
  audio: null,
  added: 0
})

const FILMS = [entry(1, 'vod', 'Örnek (2021)', 'Paket A'), entry(2, 'vod', 'Örnek 4K (2021)', 'Paket B'), entry(3, 'vod', 'Örnek (1984)', 'Paket C')]
const SERIES = [entry(1, 'series', 'Dizi (2021)', 'Paket A'), entry(2, 'series', 'Dizi 4K (2021)', 'Paket B')]

const favorites: Favorites = { rows: [], has: () => false, toggle: vi.fn() }

const seriesInfo = vi.fn(async (id: number) => ({
  seasons: [{ season: 1, episodes: [{ id: id * 10, num: 1, title: '', url: `https://panel.example/${id}`, still: null }] }]
}))

async function mount(page: React.JSX.Element, titles: VodItem[]): Promise<void> {
  vi.stubGlobal('elembi', {
    tmdb: { search: async () => [], season: async () => null, full: async () => null },
    iptv: { seriesInfo },
    store: { finished: async () => [] }
  })
  await act(
    async () =>
      void render(
        <LanguageProvider lang="tr">
          <TitleGroupsContext.Provider value={buildTitleGroups(titles, new Map())}>{page}</TitleGroupsContext.Provider>
        </LanguageProvider>
      )
  )
}

const version = (group: string): HTMLElement => screen.getByRole('button', { name: group })
const isPicked = (group: string): boolean => version(group).getAttribute('aria-pressed') === 'true'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  seriesInfo.mockClear()
})

describe('a film’s copies on its page', () => {
  const moviePage = (progress: Progress[], onPlay: (film: VodItem) => void): React.JSX.Element => (
    <ProviderMoviePage item={FILMS[0]} progress={progress} onPlay={onPlay} favorites={favorites} catalogue={FILMS} onResolved={vi.fn()} />
  )

  it('offers its copies, not another film of the same name, and plays the picked one', async () => {
    const onPlay = vi.fn()
    await mount(moviePage([], onPlay), FILMS)
    expect(isPicked('Paket A')).toBe(true)
    expect(screen.queryByRole('button', { name: 'Paket C' })).toBeNull()
    fireEvent.click(version('Paket B'))
    fireEvent.click(screen.getByRole('button', { name: 'Oynat' }))
    expect(onPlay).toHaveBeenCalledWith(FILMS[1])
  })

  it('carries on with the copy left half way', async () => {
    const onPlay = vi.fn()
    const left: Progress = { key: 'vod:2', kind: 'vod', id: 2, url: '', title: '', position: 40, duration: 100, updated: 1 }
    await mount(moviePage([left], onPlay), FILMS)
    expect(isPicked('Paket B')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Devam et' }))
    expect(onPlay).toHaveBeenCalledWith(FILMS[1])
  })
})

describe('a series’ copies on its page', () => {
  it('reads one copy at a time, and plays the episodes of the picked one', async () => {
    const onPlayEpisodes = vi.fn()
    await mount(
      <ProviderSeriesPage
        item={SERIES[0]}
        progress={[]}
        onPlayEpisodes={onPlayEpisodes}
        favorites={favorites}
        onOpenTmdb={vi.fn()}
        onOpenVod={vi.fn()}
        onPerson={vi.fn()}
        isPlayable={() => false}
        catalogue={{ index: buildProviderIndex(SERIES), pool: SERIES, groups: buildTitleGroups(SERIES, new Map()), facts: new Map() }}
      />,
      SERIES
    )
    expect(seriesInfo.mock.calls).toEqual([[1]])
    await act(async () => void fireEvent.click(version('Paket B')))
    expect(seriesInfo.mock.calls).toEqual([[1], [2]])
    fireEvent.click(screen.getByRole('button', { name: 'İlk bölümü oynat' }))
    expect(onPlayEpisodes.mock.calls[0][0]).toEqual([expect.objectContaining({ episodeId: 20, url: 'https://panel.example/2' })])
  })
})
