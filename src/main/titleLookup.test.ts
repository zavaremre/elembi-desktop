import { describe, expect, it } from 'vitest'
import { filmBudget, findTitle, titleByNumber, type AskTmdb } from './titleLookup'

interface Asked {
  path: string
  params?: Record<string, string>
}

/** TMDB answering from a table by path, language and query. */
function tmdb(answers: Record<string, unknown>): { ask: AskTmdb; asked: Asked[] } {
  const asked: Asked[] = []
  const ask = async <T,>(path: string, params?: Record<string, string>): Promise<T> => {
    asked.push({ path, params })
    const key = params?.query ? `${path} ${params.language?.slice(0, 2)} ${params.query}` : path
    return (answers[key] ?? { results: [] }) as T
  }
  return { ask, asked }
}

const film = (id: number, title: string, more: Record<string, unknown> = {}): Record<string, unknown> => ({
  id,
  title,
  original_title: title,
  poster_path: `/${id}.jpg`,
  release_date: '2010-05-01',
  original_language: 'en',
  genre_ids: [18],
  popularity: 3,
  ...more
})

describe('findTitle', () => {
  it('matches a name in one request and keeps TMDB\'s own facts', async () => {
    const { ask, asked } = tmdb({ '/search/movie tr silver harbour': { results: [film(7, 'Silver Harbour')] } })
    expect(await findTitle({ name: 'Silver Harbour (2010) [TR]', kind: 'vod' }, 'tr-TR', ask)).toEqual({
      tmdbId: 7,
      genres: [18],
      year: 2010,
      popularity: 3,
      poster: '/7.jpg',
      originalLanguage: 'en'
    })
    expect(asked).toHaveLength(1)
    expect(asked[0].params?.include_adult).toBe('false')
  })

  it('asks for a series in the TV list', async () => {
    const { ask } = tmdb({
      '/search/tv tr silver harbour': {
        results: [{ id: 9, name: 'Silver Harbour', first_air_date: '2015-01-01', genre_ids: [10759] }]
      }
    })
    const found = await findTitle({ name: 'Silver Harbour', kind: 'series' }, 'tr-TR', ask)
    expect(found).toMatchObject({ tmdbId: 9, genres: [10759], year: 2015, poster: null, originalLanguage: '' })
  })

  it('refuses a namesake of another year, and a near miss', async () => {
    const { ask } = tmdb({
      '/search/movie tr silver harbour': {
        results: [film(1, 'Silver Harbour', { release_date: '1975-01-01' }), film(2, 'Silver Harbour Nights')]
      }
    })
    expect(await findTitle({ name: 'Silver Harbour (2010)', kind: 'vod' }, 'tr-TR', ask)).toBeNull()
  })

  it('prefers a match with a poster', async () => {
    const { ask } = tmdb({
      '/search/movie tr silver harbour': {
        results: [film(1, 'Silver Harbour', { poster_path: null }), film(2, 'Silver Harbour')]
      }
    })
    expect((await findTitle({ name: 'Silver Harbour', kind: 'vod' }, 'tr-TR', ask))?.tmdbId).toBe(2)
  })

  it('tries each side of a bilingual name', async () => {
    const { ask } = tmdb({ '/search/movie tr silver harbour': { results: [film(7, 'Silver Harbour')] } })
    const found = await findTitle({ name: 'Gümüş Liman - Silver Harbour (2010)', kind: 'vod' }, 'tr-TR', ask)
    expect(found?.tmdbId).toBe(7)
  })

  it('finds a Turkish name while the interface speaks English, and keeps the English poster', async () => {
    const { ask, asked } = tmdb({
      '/search/movie en gumus liman': { results: [film(7, 'Silver Harbour', { poster_path: '/en.jpg' })] },
      '/search/movie tr gumus liman': {
        results: [film(7, 'Gümüş Liman', { original_title: 'Silver Harbour', poster_path: '/tr.jpg' })]
      }
    })
    const found = await findTitle({ name: 'Gümüş Liman', kind: 'vod' }, 'en-US', ask)
    expect(found).toMatchObject({ tmdbId: 7, poster: '/en.jpg' })
    expect(asked.map(({ params }) => params?.language)).toEqual(['en-US', 'tr-TR'])
  })

  it('reads the names a title aired under when neither language matches, of three results at most', async () => {
    const results = [1, 2, 3, 4].map((id) => film(id, `Gravhamn ${id}`))
    const { ask, asked } = tmdb({
      '/search/movie tr sis limani': { results },
      '/search/movie en sis limani': { results },
      '/movie/2/alternative_titles': { titles: [{ title: 'Sis Limanı' }] }
    })
    expect((await findTitle({ name: 'Sis Limanı', kind: 'vod' }, 'tr-TR', ask))?.tmdbId).toBe(2)
    expect(asked.filter(({ path }) => path.endsWith('alternative_titles'))).toHaveLength(2)

    const miss = tmdb({ '/search/movie tr sis limani': { results }, '/search/movie en sis limani': { results } })
    expect(await findTitle({ name: 'Sis Limanı', kind: 'vod' }, 'tr-TR', miss.ask)).toBeNull()
    expect(miss.asked).toHaveLength(5)
  })

  it('spends one request on a name TMDB has nothing for', async () => {
    const { ask, asked } = tmdb({})
    expect(await findTitle({ name: 'Nothing Like It', kind: 'vod' }, 'tr-TR', ask)).toBeNull()
    expect(asked).toHaveLength(1)
  })

  it('asks nothing for a name without a word', async () => {
    const { ask, asked } = tmdb({})
    expect(await findTitle({ name: '(2010)', kind: 'vod' }, 'tr-TR', ask)).toBeNull()
    expect(asked).toHaveLength(0)
  })

  it('passes a failure on, so it is not read as an unknown title', async () => {
    const ask: AskTmdb = async () => Promise.reject(new Error('offline'))
    await expect(findTitle({ name: 'Silver Harbour', kind: 'vod' }, 'tr-TR', ask)).rejects.toThrow('offline')
  })
})

describe('titleByNumber', () => {
  it('reads a known title in the language asked for, in one request', async () => {
    const page = { ...film(7, 'Silver Harbour'), genre_ids: undefined, genres: [{ id: 18, name: 'Drama' }, { id: 35, name: 'Comedy' }] }
    const { ask, asked } = tmdb({ '/movie/7': page })
    expect(await titleByNumber(7, 'vod', 'en-US', ask)).toEqual({
      tmdbId: 7,
      genres: [18, 35],
      year: 2010,
      popularity: 3,
      poster: '/7.jpg',
      originalLanguage: 'en'
    })
    expect(asked).toEqual([{ path: '/movie/7', params: { language: 'en-US' } }])
  })

  it('reads a series from the TV list', async () => {
    const { ask } = tmdb({ '/tv/9': { id: 9, name: 'Silver Harbour', first_air_date: '2015-01-01', genres: [{ id: 10759 }] } })
    expect(await titleByNumber(9, 'series', 'tr-TR', ask)).toMatchObject({ tmdbId: 9, genres: [10759], year: 2015, poster: null })
  })
})

describe('filmBudget', () => {
  it('reads the film\'s page, and 0 when it gives none or a slip', async () => {
    const { ask, asked } = tmdb({ '/movie/7': { budget: 1_500_000 }, '/movie/8': {}, '/movie/9': { budget: 90 } })
    expect(await filmBudget(7, ask)).toBe(1_500_000)
    expect(await filmBudget(8, ask)).toBe(0)
    expect(await filmBudget(9, ask)).toBe(0)
    expect(asked.map(({ path }) => path)).toEqual(['/movie/7', '/movie/8', '/movie/9'])
  })
})
