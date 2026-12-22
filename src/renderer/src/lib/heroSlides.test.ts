import { describe, expect, it } from 'vitest'
import { newestWithArt, providerSlide } from './heroSlides'
import type { TmdbItem, VodItem } from '@shared/types'

const film = (id: number, added: number, cover: string | null, name = `Film ${id} (2008)`): VodItem => ({
  id,
  kind: 'vod',
  name,
  cover,
  rating: 6.5,
  group: 'Films',
  country: null,
  audio: null,
  added
})

const tmdbFilm = (backdrop: string | null): TmdbItem => ({
  id: 10378,
  kind: 'movie',
  title: 'Big Buck Bunny',
  overview: 'A giant rabbit.',
  poster: '/p.jpg',
  backdrop,
  year: '2008',
  rating: 6.3,
  genres: ['Animation'],
  runtime: 10
})

describe('newestWithArt', () => {
  it('keeps films with a cover, newest first, up to the count', () => {
    const picked = newestWithArt([film(1, 10, 'a.jpg'), film(2, 30, null), film(3, 20, 'c.jpg'), film(4, 40, 'd.jpg')], 2)
    expect(picked.map((item) => item.id)).toEqual([4, 3])
  })

  it('gives a film with several copies one slide, and its place to the next film', () => {
    const films = [film(1, 30, 'a.jpg', 'Örnek 4K (2021)'), film(2, 20, 'b.jpg', 'Örnek (2021)'), film(3, 10, 'c.jpg', 'Örnek (1984)')]
    expect(newestWithArt(films, 2).map((item) => item.id)).toEqual([1, 3])
  })

  it('leaves series out and gives nothing when no film has a picture', () => {
    expect(newestWithArt([{ ...film(1, 10, 'a.jpg'), kind: 'series' }, film(2, 5, null)], 10)).toEqual([])
  })
})

describe('providerSlide', () => {
  it("uses TMDB's entry when it has a backdrop, and plays the provider's film", () => {
    const item = film(7, 1, 'cover.jpg', 'Big Buck Bunny (2008)')
    const slide = providerSlide(item, tmdbFilm('/b.jpg'))
    expect(slide).toMatchObject({ id: 10378, backdrop: '/b.jpg', vod: item })
    expect(slide?.cover).toBeUndefined()
  })

  it("falls back to the provider's name and cover, with TMDB's plot when known", () => {
    const item = film(7, 1, 'cover.jpg', 'Wing It! (2023)')
    expect(providerSlide(item, tmdbFilm(null))).toMatchObject({
      id: 7,
      kind: 'movie',
      title: 'Wing It!',
      year: '2023',
      cover: 'cover.jpg',
      overview: 'A giant rabbit.',
      vod: item
    })
    expect(providerSlide(item, null)).toMatchObject({ title: 'Wing It!', overview: '', rating: 6.5 })
  })

  it('gives no slide without any picture', () => {
    expect(providerSlide(film(7, 1, null), null)).toBeNull()
  })
})
