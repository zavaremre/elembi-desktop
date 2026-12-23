// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { ProviderSeason } from './useProviderSeries'
import { useSeriesEpisodes } from './useSeriesEpisodes'
import type { Episode, SeasonDetail, VodItem } from '@shared/types'

const COPY: VodItem = { id: 5, kind: 'series', name: 'Örnek Dizi', cover: null, rating: null, group: 'Paket', country: null, audio: null, added: 0 }

const episode = (num: number, still: string | null): ProviderSeason['episodes'][number] => ({ id: 100 + num, num, title: '', url: `http://panel.test/${num}`, still })
const SEASONS: ProviderSeason[] = [{ season: 1, episodes: [episode(1, 'http://panel.test/1.jpg'), episode(2, 'http://panel.test/2.jpg'), episode(3, null)] }]

const fact = (number: number, still: string | null): Episode => ({ number, name: `Ad ${number}`, overview: '', still, air: null, runtime: null, rating: 0 })
const SEASON: SeasonDetail = { number: 1, name: '', overview: '', poster: null, air: null, episodes: [fact(1, '/tmdb-1.jpg'), fact(2, null), fact(3, null)] }

function mount(isMatching: boolean) {
  return renderHook(
    (props: { isMatching: boolean }) =>
      useSeriesEpisodes({
        copy: COPY,
        seasons: SEASONS,
        tmdb: props.isMatching ? null : { id: 43, title: 'Örnek Dizi' },
        isMatching: props.isMatching,
        imdbId: null,
        progress: [],
        onPlayEpisodes: vi.fn()
      }).lines.map(({ still }) => still),
    {
      initialProps: { isMatching },
      wrapper: ({ children }: { children: React.ReactNode }) => <LanguageProvider lang="tr">{children}</LanguageProvider>
    }
  )
}

function stub(season: () => Promise<SeasonDetail>): void {
  vi.stubGlobal('elembi', { tmdb: { season }, store: { finishedTitles: async () => [] } })
}

afterEach(() => vi.unstubAllGlobals())

describe('the pictures of a series’ episodes', () => {
  it('are TMDB’s, and the provider’s where TMDB has none', async () => {
    stub(async () => SEASON)
    const { result } = mount(false)
    await waitFor(() => expect(result.current).toEqual(['https://image.tmdb.org/t/p/w300/tmdb-1.jpg', 'http://panel.test/2.jpg', null]))
  })

  it('wait for TMDB, so the provider’s do not flash before them', async () => {
    stub(async () => SEASON)
    const { result, rerender } = mount(true)
    await act(async () => undefined)
    expect(result.current).toEqual([undefined, undefined, undefined])
    rerender({ isMatching: false })
    expect(result.current).toEqual([undefined, undefined, undefined])
    await waitFor(() => expect(result.current[0]).toBe('https://image.tmdb.org/t/p/w300/tmdb-1.jpg'))
  })

  it('are the provider’s when TMDB does not answer', async () => {
    stub(async () => Promise.reject(new Error('offline')))
    const { result } = mount(false)
    await waitFor(() => expect(result.current).toEqual(['http://panel.test/1.jpg', 'http://panel.test/2.jpg', null]))
  })
})
