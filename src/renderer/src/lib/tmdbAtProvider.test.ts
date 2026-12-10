import { describe, expect, it } from 'vitest'
import type { TitleHit, VodItem } from '@shared/types'
import { buildProviderIndex } from './providerIndex'
import { catalogueMatches, entryKey, hitKey } from './tmdbAtProvider'

const entry = (id: number, name: string, kind: VodItem['kind'] = 'vod'): VodItem => ({
  id,
  kind,
  name,
  cover: null,
  rating: null,
  group: kind === 'vod' ? 'Yabancı Filmler' : 'Yabancı Diziler',
  country: null,
  audio: null,
  added: 0
})

/* A Turkish panel: titles under their Turkish names, as panels list them. */
const CATALOGUE = [
  entry(1, 'TR: Oda (2015)'),
  entry(2, 'TR: Dune: Çöl Gezegeni Bölüm Üç (2026)'),
  entry(3, 'TR: Oda (2015)', 'series'),
  entry(4, 'TR: Matrix (1999)')
]
const index = buildProviderIndex(CATALOGUE)

const hit = (id: number, kind: TitleHit['kind'], year: number | null, ...titles: string[]): TitleHit => ({ id, kind, year, titles })

describe('catalogueMatches', () => {
  it('finds "room" under the Turkish name the panel uses', () => {
    const { items } = catalogueMatches([hit(264644, 'movie', 2015, 'Room', 'Oda')], index)
    expect(items.map((item) => item.id)).toEqual([1])
  })

  it('finds a sequel by its Turkish title for an English query', () => {
    const { items } = catalogueMatches([hit(1, 'movie', 2026, 'Dune: Part Three', 'Dune: Çöl Gezegeni Bölüm Üç')], index)
    expect(items.map((item) => item.id)).toEqual([2])
  })

  it('keeps films and series of the same name apart', () => {
    const { items } = catalogueMatches([hit(9, 'tv', 2015, 'Room', 'Oda')], index)
    expect(items.map((item) => item.kind)).toEqual(['series'])
  })

  it('does not repeat what the name search already lists, but still maps the hit to it', () => {
    const { items, byHit } = catalogueMatches([hit(603, 'movie', 1999, 'The Matrix', 'Matrix')], index, new Set([entryKey(CATALOGUE[3])]))
    expect(items).toEqual([])
    expect(byHit.get(hitKey('movie', 603))?.id).toBe(4)
  })

  it('lists each entry once when both languages name it', () => {
    const { items } = catalogueMatches([hit(1, 'movie', 2015, 'Room'), hit(1, 'movie', 2015, 'Oda'), hit(2, 'movie', 2015, 'Oda')], index)
    expect(items.map((item) => item.id)).toEqual([1])
  })

  it('leaves out what the panel does not carry, and a year too far off', () => {
    expect(catalogueMatches([hit(5, 'movie', 2020, 'Tenet')], index).items).toEqual([])
    expect(catalogueMatches([hit(6, 'movie', 1980, 'Oda')], index).items).toEqual([])
  })
})
