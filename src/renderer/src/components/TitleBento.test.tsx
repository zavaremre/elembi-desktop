// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { TitleBento } from './TitleBento'
import { TitleGroupsContext } from '@/hooks/useTitleGroups'
import { buildTitleGroups } from '@/lib/titleGroups'
import { catalogueKey } from '@shared/catalogueKey'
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
      <TitleGroupsContext.Provider value={buildTitleGroups(base.items, new Map())}>
        <TitleBento {...base} />
      </TitleGroupsContext.Provider>
    </LanguageProvider>
  )
  const rerender = (patch: Partial<Props>) =>
    view.rerender(
      <LanguageProvider lang="tr">
        <TitleGroupsContext.Provider value={buildTitleGroups(patch.items ?? base.items, new Map())}>
          <TitleBento {...base} {...patch} />
        </TitleGroupsContext.Provider>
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

  it('fans them in the room its words leave, not over the words', async () => {
    mount()
    const tile = await screen.findByRole('button', { name: 'Bu hafta herkes bunları izliyor' })
    const [words, room, ...rest] = [...tile.children]
    expect(rest).toEqual([])
    expect(words.textContent).toContain('sağlayıcında 5')
    expect(words.querySelector('img')).toBeNull()
    expect(room.querySelectorAll('img')).toHaveLength(3)
    expect(room.className).toContain('relative')
    expect(room.className).toContain('flex-1')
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

  it('names the newest title by its TMDB number, whatever language the provider names it in', async () => {
    const search = vi.fn(async (): Promise<TmdbItem[]> => [])
    const detail = vi.fn(async (_kind: string, id: number) => film(id, 'The Newest Film'))
    vi.stubGlobal('elembi', { ...window.elembi, tmdb: { search, detail } })
    const facts = new Map([[catalogueKey(ITEMS[2]), { tmdbId: 77, genres: [], year: null, budget: null, originalLanguage: null }]])
    render(
      <LanguageProvider lang="en">
        <TitleGroupsContext.Provider value={buildTitleGroups(ITEMS, facts)}>
          <TitleBento items={ITEMS} series={false} talked={[]} topRated={[]} progress={[]} loading={false} onOpenVod={vi.fn()} onPlayVod={vi.fn()} onOpenTmdb={vi.fn()} onOpenList={vi.fn()} onAll={vi.fn()} />
        </TitleGroupsContext.Provider>
      </LanguageProvider>
    )
    expect(await screen.findByText('The Newest Film')).toBeTruthy()
    expect(detail).toHaveBeenCalledWith('movie', 77)
    expect(search).not.toHaveBeenCalled()
  })

  describe('with nothing from TMDB', () => {
    beforeEach(() => stubElembi(false))

    it('fills every tile from the catalogue, said as such', async () => {
      const { handlers } = mount({ talked: [], topRated: [] })
      const latest = await screen.findByRole('button', { name: 'Kataloğa son eklenenler' })
      expect(latest.textContent).toContain('Yeni eklenenler')
      await waitFor(() => expect([...latest.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual(['https://panel.example/c101.jpg', 'https://panel.example/c100.jpg']))
      fireEvent.click(latest)
      expect(handlers.onOpenList).toHaveBeenCalledWith('latest')

      const ranked = screen.getByRole('button', { name: 'En yüksek puanlılar' })
      expect(ranked.textContent).toContain('Katalogda')
      expect(ranked.textContent).toContain('★ 9')
      fireEvent.click(ranked)
      expect(handlers.onOpenList).toHaveBeenCalledWith('best-rated')

      expect(screen.getByRole('button', { name: /^Bugün için önerimiz: Katalog/ })).toBeTruthy()
      expect(emptyCells()).toHaveLength(0)
    })

    it('does not fan another copy of the newest film, which leads the page', async () => {
      const items = [
        entry(1, 'Eski Film', null, 'https://panel.example/1.jpg'),
        entry(2, 'Önceki Film', null, 'https://panel.example/2.jpg'),
        entry(3, 'En Yeni Film 4K', null, 'https://panel.example/3.jpg'),
        entry(4, 'En Yeni Film', null, 'https://panel.example/4.jpg')
      ]
      mount({ items, talked: [], topRated: [] })
      const latest = await screen.findByRole('button', { name: 'Kataloğa son eklenenler' })
      await waitFor(() =>
        expect([...latest.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual(['https://panel.example/2.jpg', 'https://panel.example/1.jpg'])
      )
    })

    it('fans the latest additions the best-rated tile does not already show', async () => {
      const items = [
        entry(1, 'Puanlı 1', 9, 'https://panel.example/1.jpg'),
        entry(2, 'Puanlı 2', 8.8, 'https://panel.example/2.jpg'),
        entry(3, 'Puanlı 3', 8.6, 'https://panel.example/3.jpg'),
        entry(4, 'Puanlı 4', 8.4, 'https://panel.example/4.jpg'),
        entry(5, 'Puansız 5', null, 'https://panel.example/5.jpg'),
        entry(6, 'Puansız 6', null, 'https://panel.example/6.jpg'),
        entry(7, 'Puanlı 7', 9.5, 'https://panel.example/7.jpg'),
        entry(8, 'En yeni', null, 'https://panel.example/8.jpg')
      ]
      mount({ items, talked: [], topRated: [] })
      const latest = await screen.findByRole('button', { name: 'Kataloğa son eklenenler' })
      await waitFor(() =>
        expect([...latest.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual([
          'https://panel.example/6.jpg',
          'https://panel.example/5.jpg',
          'https://panel.example/4.jpg'
        ])
      )
    })

    it('opens the whole grid from the tiles a catalogue without ratings cannot fill', async () => {
      const unrated = ITEMS.map((item) => ({ ...item, rating: null }))
      const { handlers } = mount({ items: unrated, talked: [], topRated: [] })
      await screen.findByRole('button', { name: 'Kataloğa son eklenenler' })
      const browse = screen.getByRole('button', { name: 'Tüm filmler' })
      expect(browse.querySelectorAll('img')).toHaveLength(2)
      const all = screen.getByRole('button', { name: 'Senin için: Tüm filmler' })
      fireEvent.click(browse)
      fireEvent.click(all)
      expect(handlers.onAll).toHaveBeenCalledTimes(2)
      expect(emptyCells()).toHaveLength(0)
    })

    it('draws a typographic poster for a title with no artwork at all', async () => {
      const bare = ITEMS.map((item) => ({ ...item, cover: null }))
      mount({ items: bare, talked: [], topRated: [] })
      const latest = await screen.findByRole('button', { name: 'Kataloğa son eklenenler' })
      expect(latest.querySelectorAll('[role="img"]')).toHaveLength(2)
      expect(emptyCells()).toHaveLength(0)
    })
  })

  it('keeps its tiles while TMDB asks again after a failure', async () => {
    const { rerender } = mount({ talked: [], topRated: [] })
    await screen.findByRole('button', { name: 'Kataloğa son eklenenler' })
    rerender({ talked: [], topRated: [], loading: true })
    expect(screen.getByRole('button', { name: 'Kataloğa son eklenenler' })).toBeTruthy()
    expect(bento().getAttribute('aria-busy')).toBe('false')
  })

  it('holds still tiles until TMDB first answers', () => {
    mount({ loading: true })
    expect(screen.queryByRole('button', { name: 'Bu hafta herkes bunları izliyor' })).toBeNull()
    expect(bento().getAttribute('aria-busy')).toBe('true')
  })
})
