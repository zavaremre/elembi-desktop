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
  /* jsdom has neither; the plot's card and the rails measure themselves and the window with them. */
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
  vi.stubGlobal('elembi', {
    tmdb: { search: async () => [], season: async () => null, full: async () => null },
    iptv: { seriesInfo },
    store: { finished: async () => [], finishedTitles: async () => [] }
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

const version = (name: string): HTMLElement => screen.getByRole('button', { name })
const isPicked = (name: string): boolean => version(name).getAttribute('aria-pressed') === 'true'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  seriesInfo.mockClear()
})

describe('a film’s copies on its page', () => {
  const moviePage = (progress: Progress[], onPlay: (film: VodItem) => void): React.JSX.Element => (
    <ProviderMoviePage item={FILMS[0]} progress={progress} onPlay={onPlay} favorites={favorites} catalogue={FILMS} onResolved={vi.fn()} onHistoryChange={vi.fn()} onBack={null} />
  )

  it('offers its copies, not another film of the same name, and plays the picked one', async () => {
    const onPlay = vi.fn()
    await mount(moviePage([], onPlay), FILMS)
    expect(isPicked('Standart')).toBe(true)
    /* The film of 1984 is in no row: the two of 2021 are all there are. */
    expect(screen.getAllByRole('button', { pressed: false }).filter((button) => button.className.includes('title-version'))).toEqual([version('4K')])
    expect(screen.queryByText(/Paket/)).toBeNull()
    fireEvent.click(version('4K'))
    expect(isPicked('4K')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'İzle' }))
    expect(onPlay).toHaveBeenCalledWith(FILMS[1])
  })

  it('carries on with the copy left half way', async () => {
    const onPlay = vi.fn()
    const left: Progress = { key: 'vod:2', kind: 'vod', id: 2, url: '', title: '', position: 40, duration: 100, updated: 1 }
    await mount(moviePage([left], onPlay), FILMS)
    expect(isPicked('4K')).toBe(true)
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
        onBack={null}
      />,
      SERIES
    )
    expect(seriesInfo.mock.calls).toEqual([[1]])
    fireEvent.click(screen.getByRole('button', { name: 'Sürüm: Standart' }))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Standart', '4K'])
    await act(async () => void fireEvent.click(screen.getByRole('option', { name: '4K' })))
    expect(seriesInfo.mock.calls).toEqual([[1], [2]])
    fireEvent.click(screen.getByRole('button', { name: 'İlk bölümü izle' }))
    expect(onPlayEpisodes.mock.calls[0][0]).toEqual([expect.objectContaining({ episodeId: 20, url: 'https://panel.example/2' })])
  })
})
