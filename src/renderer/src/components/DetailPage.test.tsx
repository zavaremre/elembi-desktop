// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AdultGateContext } from '@/hooks/useAdultGate'
import type { Favorites } from '@/hooks/useFavorites'
import { LanguageProvider } from '@/i18n'
import { buildProviderIndex } from '@/lib/providerIndex'
import { EACH_ITS_OWN } from '@/lib/titleGroups'
import type { MediaKind, SeasonDetail, TitlePicture, TmdbDetail, TmdbItem, VodItem } from '@shared/types'
import { DetailPage } from './DetailPage'

const entry = (id: number, kind: VodItem['kind'], name: string): VodItem => ({
  id,
  kind,
  name,
  cover: null,
  rating: null,
  group: 'Paket A',
  country: null,
  audio: null,
  added: 0
})

const listed = (id: number, kind: MediaKind, title: string, year: string): TmdbItem => ({
  id,
  kind,
  title,
  overview: '',
  poster: `/${id}.jpg`,
  backdrop: null,
  year,
  rating: 7,
  genres: []
})

const record = (kind: MediaKind, over: Partial<TmdbDetail> = {}): TmdbDetail => ({
  ...listed(10, kind, 'Örnek', '2010'),
  overview: 'Örnek bir konu.',
  tagline: '',
  status: kind === 'movie' ? 'Released' : 'Ended',
  originalTitle: 'Sample',
  originalLanguage: 'en',
  alternativeTitles: [],
  keywords: [],
  cast: [],
  fullCast: [],
  directors: [],
  crew: [],
  releaseDate: '2010-05-01',
  lastAirDate: null,
  episodeCount: null,
  budget: null,
  revenue: null,
  languages: [],
  studios: [],
  trailerKey: null,
  secondBackdrop: null,
  gallery: [],
  certification: null,
  countries: [],
  networks: [],
  voteCount: 0,
  episodeRuntime: null,
  seasonsList: [],
  similar: [],
  recommendations: [],
  imdbId: null,
  watch: { link: null, flatrate: [], free: [], rent: [], buy: [] },
  collection: null,
  genreIds: [],
  keywordIds: [],
  companies: [],
  tvNetworks: [],
  creators: [],
  ...over
})

/** Scenes /s1.jpg on, then posters /p1.jpg on. */
const pictures = (scenes: number, posters: number): TitlePicture[] => [
  ...Array.from({ length: scenes }, (_, at) => ({ path: `/s${at + 1}.jpg`, kind: 'scene' as const })),
  ...Array.from({ length: posters }, (_, at) => ({ path: `/p${at + 1}.jpg`, kind: 'poster' as const }))
]

const CAST = Array.from({ length: 14 }, (_, at) => ({ id: at + 1, name: `Oyuncu ${at + 1}`, character: '', profile: null }))
const SEASON: SeasonDetail = {
  number: 1,
  name: '',
  overview: '',
  poster: null,
  air: null,
  episodes: [{ number: 1, name: 'İlk', overview: '', still: null, air: null, runtime: 41, rating: 0 }]
}

const favorites: Favorites = { rows: [], has: () => false, toggle: vi.fn() }
const FILM = entry(1, 'vod', 'Örnek (2010)')

let seriesInfo = vi.fn()
let collection = vi.fn()

beforeEach(() => {
  seriesInfo = vi.fn(async () => ({ seasons: [{ season: 1, episodes: [{ id: 5, num: 1, title: '', url: 'https://panel.example/5', still: null }] }] }))
  collection = vi.fn(async () => [])
  const none = async (): Promise<TmdbItem[]> => []
  /* jsdom has neither; the related rails measure themselves and the window with them. */
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
  vi.stubGlobal('elembi', {
    tmdb: { collection, directorFilms: none, creatorSeries: none, franchise: none, season: async () => SEASON },
    iptv: { seriesInfo },
    store: { finished: async () => [], finishedTitles: async () => [] }
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

type Props = React.ComponentProps<typeof DetailPage>

async function open(detail: TmdbDetail | null, over: Partial<Props> = {}, adult: { confirmed: boolean; request?: () => void } = { confirmed: false }): Promise<void> {
  const page = (
    <LanguageProvider lang="tr">
      <AdultGateContext.Provider value={{ confirmed: adult.confirmed, request: adult.request ?? vi.fn(), revoke: vi.fn() }}>
        <DetailPage
          title={{ kind: detail?.kind ?? 'movie', id: 10 }}
          detail={{ data: detail, error: null, loading: false, retry: vi.fn() }}
          match={{ kind: 'missing' }}
          versions={[]}
          progress={[]}
          favorites={favorites}
          isPlayable={() => true}
          catalogue={{ index: buildProviderIndex([]), pool: [], groups: EACH_ITS_OWN, facts: new Map() }}
          onPlay={vi.fn()}
          onPlayEpisodes={vi.fn()}
          onOpenItem={vi.fn()}
          onOpenVod={vi.fn()}
          onPerson={vi.fn()}
          onManualSearch={vi.fn()}
          onHistoryChange={vi.fn()}
          onBack={null}
          {...over}
        />
      </AdultGateContext.Provider>
    </LanguageProvider>
  )
  await act(async () => void render(page))
}

const headings = (): (string | null)[] => screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)

describe('a title’s page before it can be drawn', () => {
  it('says TMDB could not be read, with a way to try again and a way back', async () => {
    const retry = vi.fn()
    const onBack = vi.fn()
    await open(null, { detail: { data: null, error: 'Bağlantı yok', loading: false, retry }, onBack })
    fireEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }))
    fireEvent.click(screen.getByRole('button', { name: 'Geri' }))
    expect(retry).toHaveBeenCalledTimes(1)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('plays the provider’s copy it was opened with while TMDB answers', async () => {
    const onPlay = vi.fn()
    await open(null, { title: { kind: 'movie', id: 10, entry: FILM }, detail: { data: null, error: null, loading: true, retry: vi.fn() }, onPlay })
    fireEvent.click(screen.getByRole('button', { name: 'İzle' }))
    expect(onPlay).toHaveBeenCalledWith(FILM)
  })

  it('does not show the title before it while the next one loads', async () => {
    await open(record('movie'), { title: { kind: 'movie', id: 11 }, detail: { data: record('movie'), error: null, loading: true, retry: vi.fn() } })
    expect(screen.queryByText('Örnek')).toBeNull()
  })

  it('does not show a film’s record on a series’ page of the same number', async () => {
    await open(record('movie'), { title: { kind: 'tv', id: 10 } })
    expect(screen.queryByText('Örnek')).toBeNull()
  })
})

describe('a film’s page', () => {
  it('has no card for what the film lacks', async () => {
    await open(record('movie', { overview: '' }), { match: { kind: 'found', item: FILM }, versions: [FILM] })
    expect(screen.getByRole('button', { name: 'İzle' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /fragmanı/ })).toBeNull()
    expect(screen.queryByText('Sürüm')).toBeNull()
    expect(screen.queryByText('Konusu')).toBeNull()
    expect(screen.queryByText('Oyuncular')).toBeNull()
    expect(screen.queryByText(/ilk filmi izle/)).toBeNull()
  })

  it('shows the cast in a card and all of it in the sheet', async () => {
    const onPerson = vi.fn()
    await open(record('movie', { fullCast: CAST }), { match: { kind: 'found', item: FILM }, versions: [FILM], onPerson })
    expect(headings()).toEqual(expect.arrayContaining(['Konusu', 'Oyuncular']))
    expect(screen.queryByText('Oyuncu 14')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tümünü gör: Oyuncular' }))
    expect(screen.getByText('Oyuncu 14')).toBeTruthy()
  })

  it('stands four titles beside the cast, which the rails under them leave out', async () => {
    const similar = Array.from({ length: 6 }, (_, at) => listed(20 + at, 'movie', `Benzer ${at + 1}`, '2012'))
    await open(record('movie', { fullCast: CAST, similar }), { match: { kind: 'found', item: FILM }, versions: [FILM] })
    const card = screen.getByRole('region', { name: 'Bunları da beğenebilirsin' })
    expect(within(card).getAllByRole('button', { name: /^Benzer/ })).toHaveLength(4)
    expect(screen.getAllByRole('button', { name: /^Benzer/ })).toHaveLength(6)
  })

  it('says all of the credits in the sheet', async () => {
    await open(record('movie', { studios: ['Örnek Yapım'] }), { match: { kind: 'found', item: FILM }, versions: [FILM] })
    expect(screen.queryByText('Örnek Yapım')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tümünü gör: Künye' }))
    expect(within(screen.getByRole('dialog', { name: 'Künye' })).getByText('Örnek Yapım')).toBeTruthy()
  })

  it('has the trailer, the film to watch first and the copies beside the picture, in that order', async () => {
    collection.mockResolvedValue([listed(9, 'movie', 'Örnek 0', '2005'), listed(10, 'movie', 'Örnek', '2010')])
    await open(record('movie', { trailerKey: 'abc', collection: { id: 3, name: 'Örnek serisi' } }), {
      match: { kind: 'found', item: FILM },
      versions: [FILM, entry(2, 'vod', 'Örnek 4K (2010)')]
    })
    const side = [screen.getByRole('button', { name: /fragmanı/ }), screen.getByRole('button', { name: /Önce ilk filmi izle/ }), screen.getByRole('heading', { name: 'Sürüm' })]
    side.slice(1).forEach((card, at) => expect(side[at].compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy())
  })

  it('leads to the first film of the series when the viewer has not seen it', async () => {
    const onOpenItem = vi.fn()
    const first = listed(9, 'movie', 'Örnek 0', '2005')
    collection.mockResolvedValue([first, listed(10, 'movie', 'Örnek', '2010')])
    await open(record('movie', { collection: { id: 3, name: 'Örnek serisi' } }), { match: { kind: 'found', item: FILM }, versions: [FILM], onOpenItem })
    fireEvent.click(screen.getByRole('button', { name: /Önce ilk filmi izle/ }))
    expect(onOpenItem).toHaveBeenCalledWith(expect.objectContaining({ id: 9 }))
    /* The card shows the series' only other film: a row of that one poster would say it twice. */
    expect(headings()).not.toContain('Örnek Serisi')
  })

  it('keeps the series’ row when it holds more than the film to watch first', async () => {
    collection.mockResolvedValue([listed(9, 'movie', 'Örnek 0', '2005'), listed(10, 'movie', 'Örnek', '2010'), listed(12, 'movie', 'Örnek 2', '2015')])
    await open(record('movie', { collection: { id: 3, name: 'Örnek serisi' } }), { match: { kind: 'found', item: FILM }, versions: [FILM] })
    expect(headings()).toContain('Örnek Serisi')
  })

  it('says the provider has none, where to watch it, and offers the search', async () => {
    const onManualSearch = vi.fn()
    await open(record('movie'), { onManualSearch })
    expect(screen.getByText('Sağlayıcı listesinde eşleşme bulunamadı')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'İzle' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'İzledim' })).toBeNull()
    expect(headings()).toContain('Nerede izlenir')
    fireEvent.click(screen.getByRole('button', { name: /ara/i }))
    expect(onManualSearch).toHaveBeenCalledWith('Örnek')
  })
})

describe('a film’s gallery', () => {
  const copies: Partial<Props> = { match: { kind: 'found', item: FILM }, versions: [FILM] }
  const film = record('movie', { trailerKey: 'abc', backdrop: '/s1.jpg', secondBackdrop: '/s2.jpg', gallery: pictures(6, 2) })
  const DIRECTOR = { id: 40, name: 'Örnek Yönetmen', job: 'Director', profile: null }

  const chosen = (dialog: HTMLElement): (string | null)[] =>
    [...dialog.querySelectorAll('.gallery-thumb[aria-pressed="true"]')].map((thumb) => thumb.getAttribute('aria-label'))

  it('stands under a trailer with no other card, without the pictures the page already shows', async () => {
    await open(film, copies)
    const card = screen.getByRole('region', { name: 'Galeri' })
    const tiles = within(card).getAllByRole('button').slice(1)
    expect(tiles.map((tile) => tile.getAttribute('aria-label'))).toEqual(['Afiş 1', 'Sahne 3', 'Sahne 4', 'Sahne 5', 'Sahne 6'])
    expect(screen.queryByRole('button', { name: 'Galeri' })).toBeNull()
  })

  it('opens large at the picture pressed, over the whole page, and gives the focus back', async () => {
    await open(film, copies)
    const tile = screen.getByRole('button', { name: 'Sahne 4' })
    tile.focus()
    fireEvent.click(tile)
    const dialog = screen.getByRole('dialog', { name: 'Örnek galerisi' })
    expect(within(dialog).getByRole('img', { name: 'Sahne 4' })).toBeTruthy()
    expect(dialog.contains(document.activeElement)).toBe(true)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(tile)
  })

  it('moves with the arrow keys, the arrows and the strip, round at the ends', async () => {
    await open(film, copies)
    fireEvent.click(screen.getByRole('button', { name: 'Tümünü gör: Galeri' }))
    const dialog = screen.getByRole('dialog')
    expect(chosen(dialog)).toEqual(['Sahne 1'])
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(chosen(dialog)).toEqual(['Afiş 2'])
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sonraki resim' }))
    expect(chosen(dialog)).toEqual(['Sahne 1'])
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sahne 5' }))
    expect(chosen(dialog)).toEqual(['Sahne 5'])
    fireEvent.click(within(dialog).getByRole('button', { name: 'Afişler' }))
    expect(chosen(dialog)).toEqual(['Afiş 1'])
  })

  it('shares the picture on show as a link', async () => {
    const copyText = vi.fn(async () => true)
    await open(film, copies)
    vi.stubGlobal('elembi', { ...window.elembi, app: { copyText } })
    fireEvent.click(screen.getByRole('button', { name: 'Afiş 1' }))
    await act(async () => void fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Paylaş' })))
    expect(copyText).toHaveBeenCalledWith('Örnek (2010)\n\nhttps://image.tmdb.org/t/p/original/p1.jpg')
  })

  it('is reached from the picture when the copies have the place', async () => {
    await open(film, { ...copies, versions: [FILM, entry(2, 'vod', 'Örnek 4K (2010)')] })
    expect(screen.queryByRole('region', { name: 'Galeri' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Galeri' }))
    expect(screen.getByRole('dialog', { name: 'Örnek galerisi' })).toBeTruthy()
  })

  it('leaves its place to the director where TMDB has too few pictures', async () => {
    const onPerson = vi.fn()
    await open({ ...film, gallery: pictures(2, 0), directors: [DIRECTOR] }, { ...copies, onPerson })
    expect(screen.queryByText('Galeri')).toBeNull()
    fireEvent.click(within(screen.getByRole('region', { name: 'Yönetmen' })).getByRole('button'))
    expect(onPerson).toHaveBeenCalledWith(expect.objectContaining({ id: 40, name: 'Örnek Yönetmen' }))
  })
})

describe('a series’ page', () => {
  const series = record('tv', { seasonsList: [{ number: 1, name: '', episodes: 1, air: null, poster: null, overview: '' }] })
  const SHOW = entry(7, 'series', 'Örnek (2010)')

  it('plays the provider’s episodes, asked for once', async () => {
    const onPlayEpisodes = vi.fn()
    await open(series, { match: { kind: 'found', item: SHOW }, onPlayEpisodes })
    expect(seriesInfo.mock.calls).toEqual([[7]])
    fireEvent.click(screen.getByRole('button', { name: 'İlk bölümü izle' }))
    expect(onPlayEpisodes.mock.calls[0]?.[0]).toEqual([expect.objectContaining({ episodeId: 5, season: 1, episode: 1 })])
  })

  it('opens the trailer over the whole page, not inside the picture its button stands on', async () => {
    await open({ ...series, trailerKey: 'abc' }, { match: { kind: 'found', item: SHOW } })
    const pill = screen.getByRole('button', { name: 'Fragman' })
    pill.focus()
    fireEvent.click(pill)
    const dialog = screen.getByRole('dialog', { name: 'Örnek fragmanı' })
    expect(dialog.closest('.title-stage')).toBeNull()
    expect(dialog.contains(document.activeElement)).toBe(true)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(pill)
  })

  it('only lists TMDB’s episodes when the provider has none, and asks the panel nothing', async () => {
    await open(series)
    expect(screen.getByText('İlk')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /İlk/ })).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('Sağlayıcı listesinde eşleşme bulunamadı')
    expect(headings()).toContain('Nerede izlenir')
    expect(seriesInfo).not.toHaveBeenCalled()
  })

  it('waits for the over-18 answer before it asks for an adult series’ episodes', async () => {
    const request = vi.fn()
    const adult = { ...SHOW, adult: true }
    await open(series, { match: { kind: 'found', item: adult } }, { confirmed: false, request })
    expect(seriesInfo).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'İzle' }))
    expect(request).toHaveBeenCalledTimes(1)
    cleanup()
    await open(series, { match: { kind: 'found', item: adult } }, { confirmed: true })
    expect(seriesInfo).toHaveBeenCalledTimes(1)
  })
})
