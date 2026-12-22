import { describe, expect, it } from 'vitest'
import { categorySizes, countShelfTitles, platformShelves } from './platforms'
import { buildTitleGroups } from './titleGroups'
import type { Channel, VodItem } from '@shared/types'

/* The cases of elembi-mobile packages/core/src/platforms.test.ts, which this file ports. */
describe('platformShelves', () => {
  it('merges the categories of one service into a single shelf', () => {
    const shelves = platformShelves([
      { group: 'NETFLIX DİZİLERİ', count: 40 },
      { group: 'NETFLIX ANİMASYON', count: 12 },
      { group: 'DISNEY+ DİZİLERİ', count: 30 }
    ])
    expect(shelves).toEqual([
      { key: 'netflix', name: 'Netflix', count: 52, categories: ['NETFLIX DİZİLERİ', 'NETFLIX ANİMASYON'], logo: null },
      { key: 'disney', name: 'Disney+', count: 30, categories: ['DISNEY+ DİZİLERİ'], logo: null }
    ])
  })

  it('leaves out categories that name no service, and one-entry categories', () => {
    const shelves = platformShelves([
      { group: 'Yerli Diziler', count: 80 },
      { group: 'BLUTV', count: 1 },
      { group: 'Amazon Prime Video', count: 5 }
    ])
    expect(shelves.map((s) => s.key)).toEqual(['prime'])
  })

  it('does not take words that merely contain a service name', () => {
    const shelves = platformShelves([
      { group: 'Maximum Action', count: 9 },
      { group: 'Primetime Classics', count: 9 },
      { group: 'HBO MAX', count: 3 }
    ])
    expect(shelves.map((s) => s.key)).toEqual(['max'])
  })

  it('gives a known service the logo TMDB files it under', () => {
    const [shelf] = platformShelves([{ group: 'APPLE TV+ DİZİLERİ', count: 4 }], [{ id: 1, name: 'Apple TV', logo: '/apple.png' }])
    expect(shelf).toMatchObject({ key: 'apple', name: 'Apple TV+', logo: 'https://image.tmdb.org/t/p/w185/apple.png' })
  })

  it("takes a broadcaster's channel logo, but never for a genre", () => {
    const channels = [
      { id: 1, name: 'TR: SHOW TV HD', logo: 'http://x/show.png' },
      { id: 2, name: 'BELGESEL TV', logo: 'http://x/belgesel.png' }
    ] as Channel[]
    const shelves = platformShelves(
      [
        { group: 'SHOW TV DİZİLERİ', count: 7 },
        { group: 'BELGESEL', count: 9 }
      ],
      [],
      channels
    )
    expect(shelves).toEqual([{ key: 'channel:show', name: 'SHOW TV', count: 7, categories: ['SHOW TV DİZİLERİ'], logo: 'http://x/show.png' }])
  })

  it('counts films and series of a category together', () => {
    const items = [{ group: 'Netflix Filmleri' }, { group: 'Netflix Filmleri' }, { group: 'Netflix Dizileri' }] as VodItem[]
    expect(categorySizes(items)).toEqual([
      { group: 'Netflix Filmleri', count: 2 },
      { group: 'Netflix Dizileri', count: 1 }
    ])
  })
})

describe('countShelfTitles', () => {
  const entry = (id: number, name: string, group: string): VodItem => ({
    id,
    kind: 'vod',
    name,
    cover: null,
    rating: null,
    group,
    country: null,
    audio: null,
    added: id
  })

  it('counts the titles a shelf’s page lists, a copy in another of its categories once', () => {
    const items = [
      entry(1, 'Örnek (2021)', 'NETFLIX FİLMLERİ'),
      entry(2, 'Örnek 4K (2021)', 'NETFLIX 4K'),
      entry(3, 'Örnek (1984)', 'NETFLIX 4K'),
      entry(4, 'Başka (2020)', 'DISNEY+'),
      entry(5, 'Üçüncü (2020)', 'DISNEY+'),
      entry(6, 'Dördüncü (2020)', 'DISNEY+'),
      entry(7, 'Beşinci (2020)', 'Dram')
    ]
    const shelves = countShelfTitles(platformShelves(categorySizes(items)), items, buildTitleGroups(items, new Map()))
    expect(shelves.map(({ key, count }) => [key, count])).toEqual([
      ['disney', 3],
      ['netflix', 2]
    ])
  })
})
