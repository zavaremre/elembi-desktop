import { describe, expect, it } from 'vitest'
import type { TmdbItem } from '../shared/types'
import { catalogueTitleOf, speaksCatalogueLanguage, withCatalogueTitles } from './catalogueTitles'

const item = (id: number, title: string, kind: TmdbItem['kind'] = 'movie', originalTitle?: string): TmdbItem => ({
  id,
  kind,
  title,
  originalTitle,
  overview: '',
  poster: '/p.jpg',
  backdrop: null,
  year: '2014',
  rating: 8,
  genres: []
})

describe('speaksCatalogueLanguage', () => {
  it('is true for Turkish however it is written, false for another language', () => {
    expect(speaksCatalogueLanguage('tr-TR')).toBe(true)
    expect(speaksCatalogueLanguage('tr')).toBe(true)
    expect(speaksCatalogueLanguage('en-US')).toBe(false)
    expect(speaksCatalogueLanguage('de-DE')).toBe(false)
  })
})

describe('withCatalogueTitles', () => {
  it('gives an English list the Turkish names the panel uses (Nolan in English)', () => {
    const english = [item(157336, 'Interstellar', 'movie', 'Interstellar'), item(27205, 'Inception', 'movie', 'Inception')]
    const turkish = [
      { id: 27205, title: 'Başlangıç' },
      { id: 157336, title: 'Yıldızlararası' }
    ]
    expect(withCatalogueTitles(english, turkish, 'movie').map((film) => film.catalogueTitle)).toEqual(['Yıldızlararası', 'Başlangıç'])
  })

  it('leaves a title alone when its Turkish name is the one it has, or the Turkish list lacks it', () => {
    const english = [item(872585, 'Oppenheimer', 'movie', 'Oppenheimer'), item(1, 'Missing')]
    const out = withCatalogueTitles(english, [{ id: 872585, title: 'Oppenheimer' }], 'movie')
    expect(out[0]).toBe(english[0])
    expect(out[1]).toBe(english[1])
  })

  it('keeps a film and a series with the same id apart', () => {
    const english = [item(1399, 'Game of Thrones', 'tv'), item(1399, 'Some Film', 'movie')]
    const turkish = [
      { id: 1399, media_type: 'movie', title: 'Bir Film' },
      { id: 1399, media_type: 'tv', name: 'Taht Oyunları' }
    ]
    expect(withCatalogueTitles(english, turkish, 'movie').map((title) => title.catalogueTitle)).toEqual(['Taht Oyunları', 'Bir Film'])
  })

  it('returns the list as it was when there is no Turkish answer (a Turkish interface, or TMDB failed)', () => {
    const english = [item(157336, 'Interstellar')]
    expect(withCatalogueTitles(english, null, 'movie')).toBe(english)
    expect(withCatalogueTitles(english, [], 'movie')).toBe(english)
  })
})

describe('catalogueTitleOf', () => {
  it('reads the Turkish title among the translations, a series by its name', () => {
    expect(
      catalogueTitleOf([
        { iso_639_1: 'en', iso_3166_1: 'US', data: { title: 'Interstellar' } },
        { iso_639_1: 'tr', iso_3166_1: 'TR', data: { title: 'Yıldızlararası' } }
      ])
    ).toBe('Yıldızlararası')
    expect(catalogueTitleOf([{ iso_639_1: 'tr', data: { name: 'Taht Oyunları' } }])).toBe('Taht Oyunları')
  })

  it('is null when the Turkish translation has no title of its own, or there is none', () => {
    expect(catalogueTitleOf([{ iso_639_1: 'tr', data: { title: '', overview: 'Bir özet' } }])).toBeNull()
    expect(catalogueTitleOf([{ iso_639_1: 'en', data: { title: 'Interstellar' } }])).toBeNull()
    expect(catalogueTitleOf(undefined)).toBeNull()
  })
})
