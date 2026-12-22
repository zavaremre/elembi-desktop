// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { candidateVariants } from './match'
import { buildProviderIndex } from './providerIndex'
import { filmTwins, knownTmdb, lookupTmdb, matchFilm } from './providerTmdb'
import type { TmdbItem, VodItem } from '@shared/types'

const film = (id: number, name: string, group = 'Filmler', extra: Partial<VodItem> = {}): VodItem => ({
  id,
  kind: 'vod',
  name,
  cover: null,
  rating: null,
  group,
  country: null,
  audio: null,
  added: 0,
  ...extra
})

const tmdbFilm = (id: number, title: string, year: string): TmdbItem =>
  ({ id, kind: 'movie', title, overview: '', poster: '/p.jpg', backdrop: null, year, rating: 7, genres: [] }) as unknown as TmdbItem

/** A TMDB that knows films by the names given, and answers every other search with nothing. */
function stubTmdb(known: Record<string, TmdbItem[]>, failing = false): { searches: string[] } {
  const searches: string[] = []
  vi.stubGlobal('elembi', {
    tmdb: {
      /* A search in another language is keyed "de-DE:query", as TMDB answers it with that language's titles. */
      search: async (query: string, language?: string): Promise<TmdbItem[]> => {
        const key = language ? `${language}:${query}` : query
        searches.push(key)
        if (failing) throw new Error('fetch failed')
        return known[key] ?? []
      },
      detail: async (_kind: string, id: number): Promise<TmdbItem> => {
        const hit = Object.values(known).flat().find((item) => item.id === id)
        if (!hit) throw new Error('no detail')
        return hit
      }
    }
  })
  return { searches }
}

/* As TMDB answers in Turkish: the Turkish title, the original one beside it. */
const SILVER = { ...tmdbFilm(1, 'Gümüşün Sesi', '2026'), originalTitle: 'Voice of the Silver' } as TmdbItem

beforeEach(() => {
  vi.unstubAllGlobals()
})

describe('candidateVariants', () => {
  it('offers both names of "Local (Original) (Year)" with the year', () => {
    const titles = candidateVariants('Gümüşün Sesi (Voice of the Silver) (2026)').map((variant) => [variant.title, variant.year])
    expect(titles).toEqual([
      ['gumusun sesi voice of the silver', 2026],
      ['gumusun sesi', 2026],
      ['voice of the silver', 2026]
    ])
  })

  it('offers the name without a leading language mark', () => {
    expect(candidateVariants('(de) Tidewalker (2018)').map((variant) => variant.title)).toContain('tidewalker')
  })

  it('still splits a dashed pair and leaves a single name alone', () => {
    expect(candidateVariants('Başlangıç - Inception (2010)').map((variant) => variant.title)).toEqual([
      'baslangic inception',
      'baslangic',
      'inception'
    ])
    expect(candidateVariants('Inception (2010)').map((variant) => variant.title)).toEqual(['inception'])
  })
})

describe('buildProviderIndex with bracketed names', () => {
  it('finds a "Local (Original)" entry from TMDB\'s title', () => {
    const entry = film(1, 'Gümüşün Sesi (Voice of the Silver) (2026)', 'SPIELFILME DEUTSCH')
    expect(buildProviderIndex([entry]).find(['Voice of the Silver'], 2026, 'vod')).toBe(entry)
    expect(buildProviderIndex([entry]).find(['Gümüşün Sesi'], 2026, 'vod')).toBe(entry)
  })
})

describe('lookupTmdb', () => {
  it('matches a "Local (Original) (Year)" name by its original title', async () => {
    stubTmdb({ 'voice of the silver': [SILVER] })
    const found = await lookupTmdb('Gümüşün Sesi (Voice of the Silver) (2026)', 'movie')
    expect(found).toEqual({ item: SILVER, failed: false })
  })

  it('turns down a film of the same name from another year', async () => {
    const tvFilm = tmdbFilm(9, 'Die Silberstimme', '1988')
    stubTmdb({ 'die silberstimme': [tvFilm], 'voice of the silver': [SILVER] })
    expect((await lookupTmdb('(de) Die Silberstimme (2026)', 'movie')).item).toBeNull()
    expect((await lookupTmdb('Die Silberstimme (1989)', 'movie')).item).toBe(tvFilm)
  })

  it('says it failed only when TMDB could not be asked', async () => {
    stubTmdb({}, true)
    expect(await lookupTmdb('Gümüşün Sesi (Voice of the Silver) (2026)', 'movie')).toEqual({ item: null, failed: true })
    stubTmdb({})
    expect(await lookupTmdb('Gümüşün Sesi (Voice of the Silver) (2026)', 'movie')).toEqual({ item: null, failed: false })
  })
})

describe('knownTmdb', () => {
  it('asks for a known title by its number, and leaves the name to answer when it cannot', async () => {
    const detail = vi.fn(async (): Promise<TmdbItem> => SILVER)
    vi.stubGlobal('elembi', { tmdb: { detail } })
    expect(await knownTmdb('movie', 90)).toBe(SILVER)
    expect(detail).toHaveBeenCalledExactlyOnceWith('movie', 90)
    expect(await knownTmdb('movie', null)).toBeNull()
    detail.mockRejectedValueOnce(new Error('offline'))
    expect(await knownTmdb('movie', 90)).toBeNull()
  })
})

describe('filmTwins', () => {
  const page = film(1, 'Die Silberstimme (Unknown Cut) (2026)', 'SPIELFILME DEUTSCH')

  it('finds other copies of the same film under other names', () => {
    const twin = film(2, 'Unknown Cut - Voice of the Silver (2026)', 'Aksiyon')
    const pool = [page, twin, film(3, 'Unknown Cut (2019)'), film(4, 'Die Silberstimme (Unknown Cut) (2026)', 'Aksiyon')]
    /* id 3 is another year; id 4 carries the same name, which would ask TMDB the same thing. */
    expect(filmTwins(page, pool)).toEqual([{ item: twin, language: null }])
  })

  it('needs both years for a one-word name, and skips series and adult entries', () => {
    const oda = film(10, 'Oda (2015)')
    const pool = [oda, film(11, 'Oda - Room'), film(12, 'Oda (2015)', 'X', { kind: 'series', name: 'Oda - The Room (2015)' }), film(13, 'Oda - Room (2015)', 'X', { adult: true }), film(14, 'The Room - Oda (2015)')]
    expect(filmTwins(oda, pool).map((twin) => twin.item.id)).toEqual([14])
  })

  it('asks about a few at most', () => {
    const pool = Array.from({ length: 10 }, (_, index) => film(100 + index, `Unknown Cut - Other ${index} (2026)`))
    expect(filmTwins(page, pool)).toHaveLength(3)
  })
})

describe('filmTwins by cover and language', () => {
  it('finds a differently named copy by a cover few entries share, with the language its category names', () => {
    const page = film(1, 'Halamın Kayığı (2022)', 'Yerli Filmler', { cover: 'http://x/kayik.jpg' })
    const german = film(2, 'Das Ruderboot meiner Tante (2022)', 'SPIELFILME DEUTSCH', { cover: 'http://x/kayik.jpg' })
    const other = film(3, 'Başka Film (2019)', 'Yerli Filmler', { cover: 'http://x/kayik.jpg' })
    expect(filmTwins(page, [page, german, other])).toEqual([{ item: german, language: 'de-DE' }])
  })

  it("leaves a provider's placeholder cover alone", () => {
    const pool = Array.from({ length: 6 }, (_, index) => film(index + 1, `Film ${index} (2024)`, 'A', { cover: 'http://x/none.jpg' }))
    expect(filmTwins(pool[0], pool)).toEqual([])
  })
})

describe('matchFilm', () => {
  it("searches a German category's copy in German after its names miss in Turkish", async () => {
    const kayik = { ...tmdbFilm(41, 'Halamın Kayığı', '2022'), originalTitle: 'Halamın Kayığı' } as TmdbItem
    const page = film(1, 'Das Ruderboot meiner Tante (2022)', 'SPIELFILME DEUTSCH')
    const { searches } = stubTmdb({ 'de-DE:das ruderboot meiner tante': [{ ...kayik, title: 'Das Ruderboot meiner Tante' }] })
    expect((await matchFilm(page, [page]))?.id).toBe(41)
    expect(searches).toEqual(['das ruderboot meiner tante', 'de-DE:das ruderboot meiner tante'])
  })

  it('reads a language mark after the year off the name', async () => {
    const glasmond = tmdbFilm(42, 'Glasmond', '2022')
    const page = film(1, 'Glasmond (2022) DE', 'Drama')
    stubTmdb({ glasmond: [glasmond] })
    expect(await matchFilm(page, [page])).toBe(glasmond)
  })

  it('does not search again for a category in the interface language', async () => {
    const page = film(1, 'Bilinmeyen Film (2020)', '[TR] Filmler')
    const { searches } = stubTmdb({})
    await matchFilm(page, [page])
    expect(searches).toEqual(['bilinmeyen film'])
  })

  it("borrows a cover twin's TMDB entry and keeps the twin's language", async () => {
    const kayik = tmdbFilm(41, 'Halamın Kayığı', '2022')
    const page = film(1, 'Der Ruderer aus Istanbul (2022)', 'Drama', { cover: 'http://x/kayik.jpg' })
    const twin = film(2, 'Halamın Kayığı (2022)', 'Yerli Filmler', { cover: 'http://x/kayik.jpg' })
    stubTmdb({ 'halamin kayigi': [kayik] })
    expect(await matchFilm(page, [page, twin])).toBe(kayik)
  })

  it('uses a twin\'s TMDB entry when this copy\'s name is unknown', async () => {
    const page = film(1, 'Die Silberstimme (2026)', 'SPIELFILME DEUTSCH')
    const twin = film(2, 'Die Silberstimme - Voice of the Silver (2026)', 'Aksiyon')
    const { searches } = stubTmdb({ 'voice of the silver': [SILVER] })
    expect(await matchFilm(page, [page, twin])).toBe(SILVER)
    expect(searches).toEqual(['die silberstimme', 'de-DE:die silberstimme', 'die silberstimme voice of the silver', 'voice of the silver'])
  })

  it('answers null when TMDB knows none of the copies, and throws when TMDB could not be reached', async () => {
    const page = film(1, 'Die Silberstimme (2026)')
    stubTmdb({})
    await expect(matchFilm(page, [page])).resolves.toBeNull()
    stubTmdb({}, true)
    await expect(matchFilm(page, [page])).rejects.toThrow()
  })
})
