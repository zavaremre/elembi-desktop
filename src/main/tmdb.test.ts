import { beforeEach, describe, expect, it, vi } from 'vitest'

/*
 * What TMDB is asked for the rows a film page and a person page match against the catalogue: in English each
 * list is read in Turkish too (Turkish panels list "Interstellar" as "Yıldızlararası"), in Turkish nothing more.
 */
let tmdbLang = 'en-US'
const asked: URL[] = []

vi.mock('./i18n', () => ({ t: (key: string) => key, uiLang: () => (tmdbLang.startsWith('en') ? 'en' : 'tr') }))
vi.mock('./config', () => ({
  config: () => ({ TMDB_LANG: tmdbLang, TMDB_REGION: 'TR', TMDB_TOKEN: 'test-token', TMDB_KEY: '' })
}))

const TITLES: Record<number, { en: string; tr: string }> = {
  157336: { en: 'Interstellar', tr: 'Yıldızlararası' },
  27205: { en: 'Inception', tr: 'Başlangıç' },
  872585: { en: 'Oppenheimer', tr: 'Oppenheimer' }
}
const film = (id: number, lang: string): Record<string, unknown> => ({
  id,
  title: lang.startsWith('tr') ? TITLES[id].tr : TITLES[id].en,
  original_title: TITLES[id].en,
  poster_path: `/${id}.jpg`,
  release_date: '2014-11-05',
  genre_ids: []
})

vi.mock('./http', () => ({
  getJson: async (address: string): Promise<unknown> => {
    const url = new URL(address)
    asked.push(url)
    const lang = url.searchParams.get('language') ?? ''
    if (url.pathname.includes('/genre/')) return { genres: [] }
    if (url.pathname.endsWith('/movie_credits'))
      return { crew: [157336, 27205, 872585].map((id) => ({ ...film(id, lang), job: 'Director', popularity: id })) }
    if (url.pathname.endsWith('/movie/1')) {
      return {
        id: 1,
        title: lang.startsWith('tr') ? 'Bir Film' : 'A Film',
        original_title: 'A Film',
        credits: {
          crew: [
            ...['Mark Fergus', 'Hawk Ostby', 'Art Marcum', 'Matt Holloway'].map((name, i) => ({ id: 100 + i, name, job: 'Screenplay' })),
            { id: 15277, name: 'Jon Favreau', job: 'Director' }
          ]
        },
        translations: { translations: [{ iso_639_1: 'tr', data: { title: 'Bir Film' } }] },
        similar: { results: [film(157336, lang)] },
        recommendations: { results: [film(27205, lang), film(872585, lang)] }
      }
    }
    throw new Error(`unexpected ${url.pathname}`)
  }
}))

beforeEach(() => {
  vi.resetModules()
  asked.length = 0
})

const languagesFor = (path: string): (string | null)[] =>
  asked.filter((url) => url.pathname.endsWith(path)).map((url) => url.searchParams.get('language'))

describe('tmdb rows matched against a Turkish catalogue', () => {
  it('reads the director’s films in Turkish too when the interface is English', async () => {
    tmdbLang = 'en-US'
    const { tmdb } = await import('./tmdb')
    const films = await tmdb.directorFilms(525)
    expect(languagesFor('/person/525/movie_credits')).toEqual(['en-US', 'tr-TR'])
    expect(films.map((item) => [item.title, item.catalogueTitle])).toEqual([
      ['Oppenheimer', undefined],
      ['Interstellar', 'Yıldızlararası'],
      ['Inception', 'Başlangıç']
    ])
  })

  it('asks nothing more in Turkish', async () => {
    tmdbLang = 'tr-TR'
    const { tmdb } = await import('./tmdb')
    const films = await tmdb.directorFilms(525)
    expect(languagesFor('/person/525/movie_credits')).toEqual(['tr-TR'])
    expect(films.every((item) => item.catalogueTitle === undefined)).toBe(true)
    await tmdb.full('movie', 1)
    expect(languagesFor('/movie/1')).toEqual(['tr-TR'])
  })

  it('gives a film page’s similar and recommended rows, and the film itself, their Turkish names in English', async () => {
    tmdbLang = 'en-US'
    const { tmdb } = await import('./tmdb')
    const detail = await tmdb.full('movie', 1)
    expect(languagesFor('/movie/1')).toEqual(['en-US', 'tr-TR'])
    expect(asked.find((url) => url.searchParams.get('language') === 'tr-TR')?.searchParams.get('append_to_response')).toBe(
      'similar,recommendations'
    )
    expect(detail.alternativeTitles).toContain('Bir Film')
    expect(detail.similar.map((item) => item.catalogueTitle)).toEqual(['Yıldızlararası'])
    expect(detail.recommendations.map((item) => item.catalogueTitle)).toEqual(['Başlangıç', undefined])
  })
})

describe('a film page’s credit line', () => {
  it('names the director first, so four writers listed ahead of him (Iron Man) do not push him off it', async () => {
    tmdbLang = 'tr-TR'
    const { tmdb } = await import('./tmdb')
    const film = await tmdb.full('movie', 1)
    expect(film.directors[0]).toEqual({ id: 15277, name: 'Jon Favreau', job: 'Director' })
    expect(film.directors).toHaveLength(4)
  })
})
