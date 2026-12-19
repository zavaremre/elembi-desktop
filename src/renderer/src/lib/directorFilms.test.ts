import { describe, expect, it } from 'vitest'
import type { TmdbItem, VodItem } from '@shared/types'
import { DIRECTOR_FILMS_MAX, directorRow } from './directorFilms'
import { buildProviderIndex } from './providerIndex'

const film = (id: number, kind: TmdbItem['kind'] = 'movie'): TmdbItem =>
  ({ id, kind, title: `Film ${id}`, overview: '', poster: '/p.jpg', backdrop: null, rating: 7, year: '2020', genres: [] })

describe('directorRow', () => {
  it('keeps the provider’s films without the page’s own, in TMDB’s order', () => {
    const films = [film(1), film(2), film(3), film(4)]
    const at = new Set([1, 3, 4])
    expect(directorRow(films, 3, (item) => at.has(item.id)).map((item) => item.id)).toEqual([1, 4])
  })

  it('is empty when the provider has none of them', () => {
    expect(directorRow([film(1), film(2)], 9, () => false)).toEqual([])
  })

  it('holds twenty at most and only films', () => {
    const films = [film(500, 'tv'), ...Array.from({ length: 30 }, (_, i) => film(i + 1))]
    const row = directorRow(films, 0, () => true)
    expect(row).toHaveLength(DIRECTOR_FILMS_MAX)
    expect(row.every((item) => item.kind === 'movie')).toBe(true)
  })

  it('finds the director’s films in English under the Turkish names the panel uses', () => {
    const entry = (id: number, name: string): VodItem =>
      ({ id, kind: 'vod', name, cover: null, rating: null, group: 'Yabancı Filmler', country: null, audio: null, added: 0 })
    const index = buildProviderIndex([
      entry(1, 'TR: Yıldızlararası (2014)'),
      entry(2, 'TR: Başlangıç (2010)'),
      entry(3, 'TR: Oppenheimer (2023)')
    ])
    // As TMDB answers in English: its titles, and the Turkish ones beside them (tmdb.ts directorFilms).
    const nolan = (id: number, title: string, year: string, catalogueTitle?: string): TmdbItem => ({
      ...film(id),
      title,
      originalTitle: title,
      year,
      catalogueTitle
    })
    const english = [nolan(157336, 'Interstellar', '2014'), nolan(27205, 'Inception', '2010'), nolan(872585, 'Oppenheimer', '2023')]
    expect(directorRow(english, 0, index.has).map((item) => item.id)).toEqual([872585])
    const named = [
      nolan(157336, 'Interstellar', '2014', 'Yıldızlararası'),
      nolan(27205, 'Inception', '2010', 'Başlangıç'),
      nolan(872585, 'Oppenheimer', '2023')
    ]
    expect(directorRow(named, 0, index.has).map((item) => item.id)).toEqual([157336, 27205, 872585])
  })
})
