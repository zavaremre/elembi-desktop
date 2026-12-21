// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { candidateVariants } from './match'
import { buildProviderIndex } from './providerIndex'
import { filmTwins, lookupTmdb, matchFilm } from './providerTmdb'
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
      search: async (query: string): Promise<TmdbItem[]> => {
        searches.push(query)
        if (failing) throw new Error('fetch failed')
        return known[query] ?? []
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

describe('filmTwins', () => {
  const page = film(1, 'Die Silberstimme (Unknown Cut) (2026)', 'SPIELFILME DEUTSCH')

  it('finds other copies of the same film under other names', () => {
    const twin = film(2, 'Unknown Cut - Voice of the Silver (2026)', 'Aksiyon')
    const pool = [page, twin, film(3, 'Unknown Cut (2019)'), film(4, 'Die Silberstimme (Unknown Cut) (2026)', 'Aksiyon')]
    /* id 3 is another year; id 4 carries the same name, which would ask TMDB the same thing. */
    expect(filmTwins(page, pool)).toEqual([twin])
  })

  it('needs both years for a one-word name, and skips series and adult entries', () => {
    const oda = film(10, 'Oda (2015)')
    const pool = [oda, film(11, 'Oda - Room'), film(12, 'Oda (2015)', 'X', { kind: 'series', name: 'Oda - The Room (2015)' }), film(13, 'Oda - Room (2015)', 'X', { adult: true }), film(14, 'The Room - Oda (2015)')]
    expect(filmTwins(oda, pool).map((item) => item.id)).toEqual([14])
  })

  it('asks about a few at most', () => {
    const pool = Array.from({ length: 10 }, (_, index) => film(100 + index, `Unknown Cut - Other ${index} (2026)`))
    expect(filmTwins(page, pool)).toHaveLength(3)
  })
})

describe('matchFilm', () => {
  it('uses a twin\'s TMDB entry when this copy\'s name is unknown', async () => {
    const page = film(1, 'Die Silberstimme (2026)', 'SPIELFILME DEUTSCH')
    const twin = film(2, 'Die Silberstimme - Voice of the Silver (2026)', 'Aksiyon')
    const { searches } = stubTmdb({ 'voice of the silver': [SILVER] })
    expect(await matchFilm(page, [page, twin])).toBe(SILVER)
    expect(searches).toEqual(['die silberstimme', 'die silberstimme voice of the silver', 'voice of the silver'])
  })

  it('answers null when TMDB knows none of the copies, and throws when TMDB could not be reached', async () => {
    const page = film(1, 'Die Silberstimme (2026)')
    stubTmdb({})
    await expect(matchFilm(page, [page])).resolves.toBeNull()
    stubTmdb({}, true)
    await expect(matchFilm(page, [page])).rejects.toThrow()
  })
})
