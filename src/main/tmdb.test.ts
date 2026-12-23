import { beforeEach, describe, expect, it, vi } from 'vitest'

/*
 * What TMDB is asked for the rows a film page and a person page match against the catalogue: in English each
 * list is read in Turkish too (Turkish panels list "Interstellar" as "Yıldızlararası"), in Turkish nothing more.
 */
let tmdbLang = 'en-US'
let discoverPages = 1
let logoLanguages: (string | null)[] = []
/** The Spanish logos of the title that keeps its Spanish name in Turkish: null for a request TMDB refuses. */
let spanishLogos: string[] | null = []
/** The film's videos, in TMDB's order. */
let videos: { key: string; site: string; type: string; iso_639_1: string }[] = []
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
    if (url.pathname.includes('/genre/')) return { genres: [{ id: 18, name: lang.startsWith('tr') ? 'Dram' : 'Drama' }] }
    if (url.pathname.endsWith('/search/movie')) return { results: [] }
    if (url.pathname.endsWith('/movie_credits'))
      return { crew: [157336, 27205, 872585].map((id) => ({ ...film(id, lang), job: 'Director', popularity: id })) }
    if (url.pathname.endsWith('/movie/1')) {
      return {
        id: 1,
        title: lang.startsWith('tr') ? 'Bir Film' : 'A Film',
        original_title: 'A Film',
        budget: 190_000_000,
        revenue: 0,
        backdrop_path: '/first.jpg',
        images: {
          backdrops: [
            { iso_639_1: 'en', file_path: '/with-title.jpg' },
            { iso_639_1: null, file_path: '/first.jpg' },
            { iso_639_1: null, file_path: '/second.jpg' }
          ]
        },
        videos: { results: videos },
        genres: [{ id: 28, name: 'Action' }, { id: 878, name: 'Science Fiction' }],
        keywords: { keywords: Array.from({ length: 20 }, (_, i) => ({ id: i + 1, name: `k${i + 1}` })) },
        production_companies: [{ id: 420, name: 'Marvel Studios' }, { id: 5, name: 'Columbia Pictures' }],
        credits: {
          crew: [
            ...['Mark Fergus', 'Hawk Ostby', 'Art Marcum', 'Matt Holloway'].map((name, i) => ({ id: 100 + i, name, job: 'Screenplay' })),
            { id: 15277, name: 'Jon Favreau', job: 'Director', profile_path: '/favreau.jpg' }
          ]
        },
        translations: { translations: [{ iso_639_1: 'tr', data: { title: 'Bir Film' } }] },
        similar: { results: [film(157336, lang)] },
        recommendations: { results: [film(27205, lang), film(872585, lang)] }
      }
    }
    if (url.pathname.endsWith('/tv/2')) {
      return {
        id: 2,
        name: 'A Series',
        last_air_date: '2013-09-29',
        number_of_episodes: 62,
        networks: [{ id: 49, name: 'HBO' }],
        /* In TMDB's own order, which is not the interface's. */
        images: { logos: logoLanguages.map((language) => ({ iso_639_1: language, file_path: `/${language ?? 'none'}.png` })) },
        created_by: [{ id: 66633, name: 'Vince Gilligan' }],
        credits: { cast: [{ id: 17419, name: 'Bryan Cranston', character: 'Walter White', profile_path: '/bc.jpg' }] },
        aggregate_credits: {
          cast: [
            { id: 17419, name: 'Bryan Cranston', profile_path: '/bc.jpg', roles: [{ character: 'Walter White' }] },
            { id: 4808, name: 'Giancarlo Esposito', profile_path: null, roles: [{ character: '' }, { character: 'Gustavo Fring' }] }
          ]
        }
      }
    }
    if (url.pathname.endsWith('/tv/71446')) {
      return {
        id: 71446,
        name: lang.startsWith('tr') ? 'La casa de papel' : 'Money Heist',
        original_name: 'La casa de papel',
        original_language: 'es',
        images: { logos: [{ iso_639_1: 'en', file_path: '/money-heist.png' }] },
        credits: { cast: [{ id: 1, name: 'Álvaro Morte', character: 'El Profesor' }] }
      }
    }
    if (url.pathname.endsWith('/tv/71446/images')) {
      if (!spanishLogos) throw new Error('refused')
      return { logos: spanishLogos.map((path) => ({ iso_639_1: 'es', file_path: path })) }
    }
    if (url.pathname.startsWith('/3/discover/')) {
      const page = Number(url.searchParams.get('page'))
      const ids = page === 1 ? [157336, 27205] : [872585, 27205]
      return { total_pages: discoverPages, results: ids.map((id) => film(id, lang)) }
    }
    if (url.pathname.endsWith('/tv_credits')) {
      return {
        crew: [
          { id: 1396, name: lang.startsWith('tr') ? 'Breaking Bad' : 'Breaking Bad', poster_path: '/bb.jpg', job: 'Creator', popularity: 50 },
          { id: 60059, name: lang.startsWith('tr') ? 'Better Call Saul' : 'Better Call Saul', poster_path: '/bcs.jpg', job: 'Creator', popularity: 80 },
          { id: 1396, name: 'Breaking Bad', poster_path: '/bb.jpg', job: 'Executive Producer', popularity: 50 },
          { id: 999, name: 'Some Show', poster_path: '/s.jpg', job: 'Writer', popularity: 99 }
        ]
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

describe('genre names', () => {
  it('follow the interface when its language changes while the app runs', async () => {
    const { tmdb } = await import('./tmdb')
    tmdbLang = 'tr-TR'
    expect((await tmdb.genres()).map(({ name }) => name)).toEqual(['Dram', 'Dram'])
    tmdbLang = 'en-US'
    expect((await tmdb.genres()).map(({ name }) => name)).toEqual(['Drama', 'Drama'])
  })
})

describe('a title’s logo', () => {
  const logosFor = async (lang: string, languages: (string | null)[]): Promise<(string | null | undefined)[]> => {
    tmdbLang = lang
    logoLanguages = languages
    vi.resetModules()
    const { tmdb } = await import('./tmdb')
    /* The hero's answer and the title page's. */
    return [(await tmdb.detail('tv', 2)).logo, (await tmdb.full('tv', 2)).logo]
  }

  it('is the Turkish one in the Turkish interface, wherever TMDB lists it, else the English one', async () => {
    expect(await logosFor('tr-TR', ['en', null, 'en', 'tr'])).toEqual(['/tr.png', '/tr.png'])
    expect(await logosFor('tr-TR', [null, 'en'])).toEqual(['/en.png', '/en.png'])
  })

  it('is the English one in the English interface', async () => {
    expect(await logosFor('en-US', ['tr', null, 'en'])).toEqual(['/en.png', '/en.png'])
  })

  it('changes with the interface language while the app runs', async () => {
    logoLanguages = ['en', 'tr']
    const { tmdb } = await import('./tmdb')
    tmdbLang = 'tr-TR'
    expect((await tmdb.full('tv', 2)).logo).toBe('/tr.png')
    tmdbLang = 'en-US'
    expect((await tmdb.full('tv', 2)).logo).toBe('/en.png')
    expect((await tmdb.detail('tv', 2)).logo).toBe('/en.png')
  })
})

describe('the logo of a title that keeps its original name', () => {
  const logosFor = async (lang: string): Promise<(string | null | undefined)[]> => {
    tmdbLang = lang
    const { tmdb } = await import('./tmdb')
    return [(await tmdb.detail('tv', 71446)).logo, (await tmdb.full('tv', 71446)).logo]
  }
  const originalAsked = (): (string | null)[] =>
    asked.filter((url) => url.pathname.endsWith('/images')).map((url) => url.searchParams.get('include_image_language'))

  it('is the original one, read with one request more; in English its English name keeps the English logo', async () => {
    spanishLogos = ['/casa.png', '/casa-2.png']
    expect(await logosFor('tr-TR')).toEqual(['/casa.png', '/casa.png'])
    /* The hero's and the page's: the same address, which the real fetcher answers once (http.ts). */
    expect(originalAsked()).toEqual(['es', 'es'])
    expect(new Set(asked.filter((url) => url.pathname.endsWith('/images')).map(String)).size).toBe(1)
    asked.length = 0
    expect(await logosFor('en-US')).toEqual(['/money-heist.png', '/money-heist.png'])
    expect(originalAsked()).toEqual([])
  })

  it('stays the English one when TMDB refuses that request or has no original logo', async () => {
    spanishLogos = null
    expect(await logosFor('tr-TR')).toEqual(['/money-heist.png', '/money-heist.png'])
    spanishLogos = []
    expect(await logosFor('tr-TR')).toEqual(['/money-heist.png', '/money-heist.png'])
  })
})

describe('askTmdb', () => {
  it('sends the language it is given and no region, whose release dates are not the film’s own year', async () => {
    tmdbLang = 'tr-TR'
    const { askTmdb } = await import('./tmdb')
    await askTmdb('/search/movie', { query: 'silver harbour', language: 'en-US' })
    expect(asked[0].searchParams.get('language')).toBe('en-US')
    expect(asked[0].searchParams.has('region')).toBe(false)
  })
})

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

describe('a title page’s studio, universe and creator rows', () => {
  it('reads a studio’s best known films by all of its company records, one page when there is one', async () => {
    tmdbLang = 'tr-TR'
    discoverPages = 1
    const { tmdb } = await import('./tmdb')
    const films = await tmdb.franchise('movie', { by: 'companies', ids: [420, 7505] })
    const discover = asked.filter((url) => url.pathname === '/3/discover/movie')
    expect(discover).toHaveLength(1)
    expect(discover[0].searchParams.get('with_companies')).toBe('420|7505')
    expect(discover[0].searchParams.get('sort_by')).toBe('vote_count.desc')
    expect(films.map((item) => item.id)).toEqual([157336, 27205])
  })

  it('reads a second page when TMDB has one, each title once, in Turkish too in English', async () => {
    tmdbLang = 'en-US'
    discoverPages = 5
    const { tmdb } = await import('./tmdb')
    const films = await tmdb.franchise('movie', { by: 'keyword', id: 180547 })
    const discover = asked.filter((url) => url.pathname === '/3/discover/movie')
    expect(discover.map((url) => [url.searchParams.get('page'), url.searchParams.get('language')])).toEqual([
      ['1', 'en-US'],
      ['1', 'tr-TR'],
      ['2', 'en-US'],
      ['2', 'tr-TR']
    ])
    expect(discover[0].searchParams.get('with_keywords')).toBe('180547')
    expect(films.map((item) => [item.id, item.catalogueTitle])).toEqual([
      [157336, 'Yıldızlararası'],
      [27205, 'Başlangıç'],
      [872585, undefined]
    ])
  })

  it('reads a channel’s series by its networks and asks nothing for a bad query', async () => {
    tmdbLang = 'tr-TR'
    discoverPages = 1
    const { tmdb } = await import('./tmdb')
    await tmdb.franchise('tv', { by: 'networks', ids: [49, 3186] })
    expect(asked.find((url) => url.pathname === '/3/discover/tv')?.searchParams.get('with_networks')).toBe('49|3186')
    asked.length = 0
    expect(await tmdb.franchise('movie', { by: 'companies', ids: [] })).toEqual([])
    expect(await tmdb.franchise('movie', { by: 'companies', ids: Array.from({ length: 9 }, (_, i) => i + 1) })).toEqual([])
    expect(asked.filter((url) => url.pathname.includes('/discover/'))).toHaveLength(0)
  })

  it('lists the series someone created, best known first, each once', async () => {
    tmdbLang = 'tr-TR'
    const { tmdb } = await import('./tmdb')
    const series = await tmdb.creatorSeries(66633)
    expect(series.map((item) => [item.id, item.kind])).toEqual([
      [60059, 'tv'],
      [1396, 'tv']
    ])
  })

  it('gives the page every genre and keyword id, a film’s companies and a series’ channels and creators', async () => {
    tmdbLang = 'tr-TR'
    const { tmdb } = await import('./tmdb')
    const film = await tmdb.full('movie', 1)
    expect(film.genreIds).toEqual([28, 878])
    expect(film.keywords).toHaveLength(18)
    expect(film.keywordIds).toHaveLength(20)
    expect(film.companies).toEqual([{ id: 420, name: 'Marvel Studios' }, { id: 5, name: 'Columbia Pictures' }])
    expect(film.tvNetworks).toEqual([])
    const series = await tmdb.full('tv', 2)
    expect(series.tvNetworks).toEqual([{ id: 49, name: 'HBO' }])
    expect(series.creators).toEqual([{ id: 66633, name: 'Vince Gilligan' }])
    expect(series.companies).toEqual([])
  })
})

describe('a title page’s facts', () => {
  it('takes a film’s money and a series’ years and episodes from the answer already read, null where TMDB says 0', async () => {
    tmdbLang = 'tr-TR'
    const { tmdb } = await import('./tmdb')
    const film = await tmdb.full('movie', 1)
    expect([film.budget, film.revenue, film.lastAirDate, film.episodeCount]).toEqual([190_000_000, null, null, null])
    const series = await tmdb.full('tv', 2)
    expect([series.budget, series.lastAirDate, series.episodeCount]).toEqual([null, '2013-09-29', 62])
  })

  it('takes a second picture without words on it, never the page’s own again', async () => {
    const { tmdb } = await import('./tmdb')
    expect((await tmdb.full('movie', 1)).secondBackdrop).toBe('/second.jpg')
    expect((await tmdb.full('tv', 2)).secondBackdrop).toBeNull()
  })

  it('takes the gallery from the same answer, without another request', async () => {
    tmdbLang = 'tr-TR'
    const { tmdb } = await import('./tmdb')
    const film = await tmdb.full('movie', 1)
    expect(film.gallery.filter(({ kind }) => kind === 'scene').map(({ path }) => path)).toEqual(['/first.jpg', '/second.jpg', '/with-title.jpg'])
    expect(asked.some((url) => url.pathname.endsWith('/images'))).toBe(false)
  })
})

describe('a title page’s trailer', () => {
  const video = (key: string, language: string, type = 'Trailer', site = 'YouTube'): (typeof videos)[number] => ({
    key,
    site,
    type,
    iso_639_1: language
  })
  const trailerOf = async (lang: string, list: typeof videos): Promise<string | null> => {
    tmdbLang = lang
    videos = list
    vi.resetModules()
    const { tmdb } = await import('./tmdb')
    return (await tmdb.full('movie', 1)).trailerKey
  }

  it('is asked for in the interface’s language, the other one and none: in Turkish alone TMDB gives few films any', async () => {
    await trailerOf('tr-TR', [])
    await trailerOf('en-US', [])
    /* The request that reads the page; in English a second one asks for the film's Turkish name only. */
    const pages = asked.filter((url) => url.searchParams.get('append_to_response')?.includes('videos'))
    expect(pages.map((url) => url.searchParams.get('include_video_language'))).toEqual(['tr,en,null', 'en,tr,null'])
  })

  it('is the interface’s own, else another language’s, else a teaser', async () => {
    const list = [video('teaser', 'tr', 'Teaser'), video('english', 'en'), video('turkish', 'tr')]
    expect(await trailerOf('tr-TR', list)).toBe('turkish')
    expect(await trailerOf('en-US', list)).toBe('english')
    expect(await trailerOf('tr-TR', list.slice(0, 2))).toBe('english')
    expect(await trailerOf('tr-TR', list.slice(0, 1))).toBe('teaser')
  })

  it('is none without a video the app can play', async () => {
    expect(await trailerOf('tr-TR', [])).toBeNull()
    expect(await trailerOf('tr-TR', [video('elsewhere', 'tr', 'Trailer', 'Vimeo'), video('clip', 'tr', 'Clip')])).toBeNull()
  })
})

describe('what a title’s page asks for', () => {
  it('waits in the shared queue ahead of the filler, so that the sum stays under what TMDB takes', async () => {
    tmdbLang = 'en-US'
    const { tmdbPool } = await import('./tmdbPool')
    const { tmdb } = await import('./tmdb')
    const asker = vi.spyOn(tmdbPool, 'asker')
    await tmdb.full('movie', 1)
    await tmdb.directorFilms(525)
    await tmdb.creatorSeries(66633)
    /* Each in English and in Turkish. */
    expect(asker.mock.calls).toEqual(Array.from({ length: 6 }, () => ['title']))
    asker.mockRestore()
  })
})

describe('a film page’s credit line', () => {
  it('names the director first, so four writers listed ahead of him (Iron Man) do not push him off it', async () => {
    tmdbLang = 'tr-TR'
    const { tmdb } = await import('./tmdb')
    const film = await tmdb.full('movie', 1)
    expect(film.directors[0]).toEqual({ id: 15277, name: 'Jon Favreau', job: 'Director', profile: '/favreau.jpg' })
    expect(film.directors).toHaveLength(4)
  })
})

describe('a title page’s cast', () => {
  it('is everyone a series ever had, not only the regulars of its last season', async () => {
    tmdbLang = 'tr-TR'
    const { tmdb } = await import('./tmdb')
    const series = await tmdb.full('tv', 2)
    expect(series.fullCast).toEqual([
      { id: 17419, name: 'Bryan Cranston', character: 'Walter White', profile: '/bc.jpg' },
      { id: 4808, name: 'Giancarlo Esposito', character: 'Gustavo Fring', profile: null }
    ])
    expect(series.cast).toEqual(series.fullCast)
  })

  it('is the regulars where TMDB has not summed the seasons up', async () => {
    const { tmdb } = await import('./tmdb')
    expect((await tmdb.full('tv', 71446)).fullCast.map(({ name }) => name)).toEqual(['Álvaro Morte'])
  })

  it('asks for the sum with a series only, in the page’s one request', async () => {
    tmdbLang = 'tr-TR'
    const { tmdb } = await import('./tmdb')
    await tmdb.full('movie', 1)
    await tmdb.full('tv', 2)
    const appended = (path: string): string[] =>
      asked.filter((url) => url.pathname.endsWith(path)).map((url) => url.searchParams.get('append_to_response') ?? '')
    expect(appended('/movie/1')).toHaveLength(1)
    expect(appended('/movie/1')[0]).not.toContain('aggregate_credits')
    expect(appended('/tv/2')).toHaveLength(1)
    expect(appended('/tv/2')[0].split(',')).toContain('aggregate_credits')
  })
})
