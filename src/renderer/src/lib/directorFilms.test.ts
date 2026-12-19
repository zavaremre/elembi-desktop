import { describe, expect, it } from 'vitest'
import type { TmdbItem } from '@shared/types'
import { DIRECTOR_FILMS_MAX, directorRow } from './directorFilms'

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
})
