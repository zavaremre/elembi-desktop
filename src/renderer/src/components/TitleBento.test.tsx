// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { TitleBento } from './TitleBento'
import type { ArtworkRequest, TmdbItem, VodItem } from '@shared/types'

const film = (id: number, title: string, rating = 8): TmdbItem => ({
  id,
  kind: 'movie',
  title,
  overview: '',
  poster: `/p${id}.jpg`,
  backdrop: `/b${id}.jpg`,
  year: '2024',
  rating,
  genres: []
})

const entry = (id: number, name: string, rating: number | null, cover: string | null = null, kind: VodItem['kind'] = 'vod'): VodItem => ({
  id,
  kind,
  name,
  cover,
  rating,
  group: 'Filmler',
  country: 'TR',
  audio: null,
  added: id
})

const TALKED = [film(1, 'Hayatımın En Kötü Günü'), film(2, 'İkinci Film'), film(3, 'Üçüncü Film'), film(4, 'Dördüncü Film'), film(5, 'Beşinci Film')]
const TOP_RATED = [film(11, 'Baba', 8.7), film(12, 'Esaretin Bedeli', 8.7), film(13, 'Kara Şövalye', 8.5), film(14, 'Schindler’in Listesi', 8.6), film(15, 'Yeşil Yol', 8.5)]
const ITEMS = [entry(100, 'Katalog İyi', 9, 'https://panel.example/c100.jpg'), entry(101, 'Katalog Orta', 7.5, 'https://panel.example/c101.jpg'), entry(102, 'En Yeni Film', 6, 'https://panel.example/c102.jpg')]

type Props = React.ComponentProps<typeof TitleBento>

const mount = (props: Partial<Props> = {}) => {
  const handlers = { onOpenVod: vi.fn(), onPlayVod: vi.fn(), onOpenTmdb: vi.fn(), onOpenList: vi.fn(), onAll: vi.fn() }
  const base: Props = { items: ITEMS, series: false, talked: TALKED, topRated: TOP_RATED, progress: [], loading: false, ...handlers, ...props }
  const view = render(
    <LanguageProvider lang="tr">
      <TitleBento {...base} />
    </LanguageProvider>
  )
  const rerender = (patch: Partial<Props>) =>
    view.rerender(
      <LanguageProvider lang="tr">
        <TitleBento {...base} {...patch} />
      </LanguageProvider>
    )
  return { handlers, rerender }
}

/** TMDB matching no provider title: every catalogue tile falls back on the provider's own covers. */
const stubElembi = (tmdbPosters: boolean) =>
  vi.stubGlobal('elembi', {
    tmdb: { search: async () => [] },
    art: {
      posters: async (requests: ArtworkRequest[]) =>
        Object.fromEntries(requests.map((request) => [request.key, tmdbPosters ? `/art-${request.key}.jpg` : null]))
    }
  })

const bento = (): HTMLElement => screen.getByRole('region', { name: 'Öne çıkanlar' })
/** The cells left as still blocks: none once everything has answered. */
const emptyCells = (): Element[] => [...bento().children].filter((cell) => cell.getAttribute('aria-hidden') === 'true')

describe('TitleBento', () => {
  beforeEach(() => stubElembi(true))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('makes "Çok konuşulanlar" the way into its list, named after it, not after its first film', async () => {
    const { handlers } = mount()
    const tile = await screen.findByRole('button', { name: 'Bu hafta herkes bunları izliyor' })
    const description = (tile.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
      .join(' ')
    expect(description).toBe('Çok konuşulanlar Bu hafta TMDB’de en popüler · sağlayıcında 5')
    expect(tile.textContent).not.toContain('Hayatımın En Kötü Günü')
    fireEvent.click(tile)
    expect(handlers.onOpenList).toHaveBeenCalledWith('trending')
    expect(handlers.onOpenTmdb).not.toHaveBeenCalled()
  })

  it('fans out the first three of that list', async () => {
    mount()
    const tile = await screen.findByRole('button', { name: 'Bu hafta herkes bunları izliyor' })
    const fanned = [...tile.querySelectorAll('img')].map((img) => img.getAttribute('src'))
    expect(fanned).toEqual(['https://image.tmdb.org/t/p/w342/p1.jpg', 'https://image.tmdb.org/t/p/w342/p2.jpg', 'https://image.tmdb.org/t/p/w342/p3.jpg'])
  })

  it('opens the whole best-rated list from its tile', async () => {
    const { handlers } = mount()
    fireEvent.click(await screen.findByRole('button', { name: 'En yüksek puanlılar' }))
    expect(handlers.onOpenList).toHaveBeenCalledWith('top-rated')
  })

  it('opens the provider’s own best rated when TMDB vouches for fewer than four', async () => {
    const { handlers } = mount({ topRated: TOP_RATED.slice(0, 2) })
    const tile = await screen.findByRole('button', { name: 'En yüksek puanlılar' })
    await waitFor(() => expect(tile.textContent).toContain('Katalogda'))
    fireEvent.click(tile)
    expect(handlers.onOpenList).toHaveBeenCalledWith('best-rated')
  })

  it('still opens the day’s pick as its one title', async () => {
    const { handlers } = mount()
    const pick = await screen.findByRole('button', { name: /^Bugün için önerimiz: / })
    fireEvent.click(pick)
    expect(handlers.onOpenTmdb).toHaveBeenCalledTimes(1)
    expect(handlers.onOpenList).not.toHaveBeenCalled()
  })

  it.each([
    ['a film', false],
    ['a series', true]
  ])('lays the newest title’s poster blurred behind %s, and sharp at the right', async (_, series) => {
    mount({ series })
    const play = await screen.findByRole('button', { name: 'Oynat' })
    const lead = play.closest('.col-span-2') as HTMLElement
    const pictures = [...lead.querySelectorAll('img')]
    const ground = pictures.find((img) => img.style.filter.includes('blur'))
    expect(ground?.getAttribute('src')).toBe('https://panel.example/c102.jpg')
    expect(ground?.style.transform).toBe('scale(1.2)')
    expect(pictures.filter((img) => img.getAttribute('src') === 'https://panel.example/c102.jpg')).toHaveLength(2)
    expect(pictures.some((img) => img.getAttribute('src')?.includes('/b'))).toBe(false)
  })

})
