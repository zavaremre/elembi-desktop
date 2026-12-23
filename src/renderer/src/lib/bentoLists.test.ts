import { describe, expect, it } from 'vitest'
import { makeT } from '@shared/i18n'
import {
  CATALOGUE_LIST,
  bentoCollection,
  bentoListView,
  catalogueBestRated,
  isBentoCollection,
  latestAdditions,
  parseBentoCollection,
  talkedAbout,
  weeklyTop,
  WEEKLY_TOP,
  type BentoSources
} from './bentoLists'
import { buildTitleGroups } from './titleGroups'
import type { TmdbItem, VodItem } from '@shared/types'

const film = (id: number, title: string, poster: string | null = `/p${id}.jpg`, rating = 7): TmdbItem => ({
  id,
  kind: 'movie',
  title,
  overview: '',
  poster,
  backdrop: null,
  year: '2024',
  rating,
  genres: []
})

const entry = (id: number, name: string, rating: number | null, kind: VodItem['kind'] = 'vod', added = id): VodItem => ({
  id,
  kind,
  name,
  cover: null,
  rating,
  group: 'Filmler',
  country: 'TR',
  audio: null,
  added
})

/** The titles as their names alone tell them apart. */
const named = (items: VodItem[]): ReturnType<typeof buildTitleGroups> => buildTitleGroups(items, new Map())

const sources = (patch: Partial<BentoSources> = {}): BentoSources => ({
  talked: { movie: [], tv: [] },
  topRated: { movie: [], tv: [] },
  catalogue: { movie: [], tv: [] },
  groups: buildTitleGroups([...(patch.catalogue?.movie ?? []), ...(patch.catalogue?.tv ?? [])], new Map()),
  ...patch
})

describe('bento collections', () => {
  it('names each list and kind, and reads them back', () => {
    expect(bentoCollection('trending', 'movie')).toBe('bento-trending-movie')
    expect(parseBentoCollection('bento-top-rated-tv')).toEqual({ list: 'top-rated', kind: 'tv' })
    expect(parseBentoCollection('bento-best-rated-movie')).toEqual({ list: 'best-rated', kind: 'movie' })
    expect(parseBentoCollection('bento-latest-tv')).toEqual({ list: 'latest', kind: 'tv' })
    expect(isBentoCollection('bento-trending-tv')).toBe(true)
  })

  it('leaves the other collections alone', () => {
    expect(parseBentoCollection('top-rated')).toBeNull()
    expect(parseBentoCollection('provider-vod')).toBeNull()
    expect(parseBentoCollection('bento-nothing-movie')).toBeNull()
    expect(isBentoCollection(null)).toBe(false)
  })
})

describe('weeklyTop', () => {
  const week = Array.from({ length: 12 }, (_, i) => film(i + 1, `Film ${i + 1}`))
  const show: TmdbItem = { ...film(90, 'Dizi 90'), kind: 'tv' }

  it('keeps the first ten of the kind with a poster, in the order of the week', () => {
    const top = weeklyTop([show, film(50, 'Afişsiz', null), ...week], 'movie')
    expect(top).toHaveLength(WEEKLY_TOP)
    expect(top.map((item) => item.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it('is empty when the week has no more at the provider than the tile already shows', () => {
    expect(weeklyTop(week.slice(0, 3), 'movie')).toEqual([])
    expect(weeklyTop(week.slice(0, 4), 'movie')).toHaveLength(4)
    expect(weeklyTop(week, 'tv')).toEqual([])
  })
})

describe('talkedAbout', () => {
  it('is this week’s trending at the provider, in TMDB order, without titles that have no poster', () => {
    const trending = [film(1, 'A'), film(2, 'B', null), film(3, 'C'), film(4, 'D')]
    const popular = [film(9, 'Popüler')]
    expect(talkedAbout(trending, popular).map((item) => item.title)).toEqual(['A', 'C', 'D'])
  })

  it('takes TMDB’s popular titles at the provider when fewer than three of the week’s are there', () => {
    const trending = [film(1, 'A'), film(2, 'B', null)]
    const popular = [film(7, 'P1'), film(8, 'P2'), film(9, 'P3'), film(10, 'P4')]
    expect(talkedAbout(trending, popular).map((item) => item.id)).toEqual([7, 8, 9, 10])
  })

  it('keeps the week’s few when the popular list has no more', () => {
    expect(talkedAbout([film(1, 'A')], [film(7, 'P1', null)]).map((item) => item.id)).toEqual([1])
    expect(talkedAbout([], [])).toEqual([])
  })
})

describe('catalogueBestRated', () => {
  it('ranks by the provider’s rating, leaving out tens and unrated titles', () => {
    const items = [entry(1, 'Orta', 6.1), entry(2, 'Gürültü', 10), entry(3, 'İyi', 8.4), entry(4, 'Puansız', null), entry(5, 'Sıfır', 0)]
    expect(catalogueBestRated(items, named(items), 10).map((item) => item.name)).toEqual(['İyi', 'Orta'])
  })

  it('keeps one entry for a film’s copies with the same name and year', () => {
    const items = [entry(1, 'Yıldızlararası (2014)', 8.6), entry(2, 'Yıldızlararası (2014)', 8.6), entry(3, 'Yıldızlararası (1990)', 5)]
    expect(catalogueBestRated(items, named(items), 10).map((item) => item.id)).toEqual([1, 3])
  })

  it('stops at the limit', () => {
    const items = Array.from({ length: 60 }, (_, i) => entry(i + 1, `Film ${i + 1}`, 9 - i / 100))
    expect(catalogueBestRated(items, named(items), CATALOGUE_LIST)).toHaveLength(CATALOGUE_LIST)
  })
})

describe('latestAdditions', () => {
  it('puts the newest first, one entry per title, unrated ones too', () => {
    const items = [entry(1, 'Eski', null, 'vod', 100), entry(2, 'Yeni (2024)', 7, 'vod', 300), entry(3, 'Yeni (2024)', 7, 'vod', 299), entry(4, 'Orta', null, 'vod', 200)]
    expect(latestAdditions(items, named(items), 10).map((item) => item.id)).toEqual([2, 4, 1])
  })

  it('stops at the limit and leaves the list it was given as it was', () => {
    const items = [entry(1, 'A', null, 'vod', 1), entry(2, 'B', null, 'vod', 2), entry(3, 'C', null, 'vod', 3)]
    expect(latestAdditions(items, named(items), 2).map((item) => item.id)).toEqual([3, 2])
    expect(items.map((item) => item.id)).toEqual([1, 2, 3])
  })
})

describe('bentoListView', () => {
  const t = makeT('tr')

  it('opens "Çok konuşulanlar" as the whole list the tile previews, in TMDB order, with the tile’s words', () => {
    const movie = [film(1, 'Hayatımın En Kötü Günü'), film(3, 'İkinci'), film(4, 'Üçüncü'), film(5, 'Dördüncü')]
    const view = bentoListView('trending', 'movie', sources({ talked: { movie, tv: [] } }), t)
    expect(view.kind).toBe('tmdb')
    expect(view.items.map((item) => item.id)).toEqual([1, 3, 4, 5])
    expect(view.caption).toBe('Çok konuşulanlar')
    expect(view.title).toBe('Bu hafta herkes bunları izliyor')
    expect(view.meta).toBe('Bu hafta TMDB’de en popüler · sağlayıcında 4')
  })

  it('reads the series list on the Series page', () => {
    const tv = [{ ...film(9, 'Eşref Tek'), kind: 'tv' as const }]
    const view = bentoListView('trending', 'tv', sources({ talked: { movie: [film(1, 'Film')], tv } }), t)
    expect(view.items.map((item) => item.id)).toEqual([9])
  })

  it('opens the best rated as TMDB’s whole list at the provider', () => {
    const movie = [film(1, 'Baba', '/b.jpg', 8.7), film(2, 'No poster', null, 8.6), film(3, 'Esaretin Bedeli', '/e.jpg', 8.7)]
    const view = bentoListView('top-rated', 'movie', sources({ topRated: { movie, tv: [] } }), t)
    expect(view.kind).toBe('tmdb')
    expect(view.items.map((item) => item.id)).toEqual([1, 3])
    expect(view.title).toBe('En yüksek puanlılar')
    expect(view.meta).toBe('TMDB puanına göre · sağlayıcında 2')
  })

  it('opens the provider’s own best rated when TMDB could not vouch for the tile', () => {
    const tv = [entry(1, 'Dizi A', 7, 'series'), entry(2, 'Dizi B', 9, 'series')]
    const view = bentoListView('best-rated', 'tv', sources({ catalogue: { movie: [], tv } }), t)
    expect(view.kind).toBe('provider')
    expect(view.items.map((item) => item.id)).toEqual([2, 1])
    expect(view.title).toBe('En yüksek puanlılar')
    expect(view.meta).toBe('Sağlayıcı puanına göre · 2 başlık')
  })

  it('opens the catalogue’s latest additions when TMDB knows none of the week’s titles there', () => {
    const movie = [entry(1, 'Eski', null, 'vod', 1), entry(2, 'Yeni', null, 'vod', 2)]
    const view = bentoListView('latest', 'movie', sources({ catalogue: { movie, tv: [] } }), t)
    expect(view.kind).toBe('provider')
    expect(view.items.map((item) => item.id)).toEqual([2, 1])
    expect(view.caption).toBe('Yeni eklenenler')
    expect(view.title).toBe('Kataloğa son eklenenler')
    expect(view.meta).toBe('Sağlayıcının en yenileri · 2 başlık')
  })

  it('says it in English too', () => {
    const view = bentoListView('trending', 'movie', sources({ talked: { movie: [film(1, 'A')], tv: [] } }), makeT('en'))
    expect(view.caption).toBe('Most talked about')
    expect(view.title).toBe('Everyone’s watching these this week')
    expect(view.meta).toBe('Most popular on TMDB this week · 1 at your provider')
  })
})
