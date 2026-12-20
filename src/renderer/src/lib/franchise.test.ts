import { describe, expect, it } from 'vitest'
import {
  BROAD_COMPANIES,
  BROAD_NETWORKS,
  FRANCHISE_STUDIOS,
  NETWORK_BRANDS,
  UNIVERSES,
  franchiseKey,
  franchiseSource,
  type FranchiseFacts
} from './franchise'

const film = (companies: [number, string][], keywordIds: number[] = []): FranchiseFacts => ({
  kind: 'movie',
  keywordIds,
  companies: companies.map(([id, name]) => ({ id, name })),
  tvNetworks: []
})
const series = (networks: [number, string][]): FranchiseFacts => ({
  kind: 'tv',
  keywordIds: [],
  companies: [],
  tvNetworks: networks.map(([id, name]) => ({ id, name }))
})

describe('franchiseSource', () => {
  it('takes a universe keyword before the studios (Spider-Man: No Way Home)', () => {
    const source = franchiseSource(film([[420, 'Marvel Studios'], [5, 'Columbia Pictures']], [9715, 180547]), 'tr')
    expect(source).toEqual({ kind: 'universe', name: 'Marvel Sinematik Evreni', query: { by: 'keyword', id: 180547 } })
    expect(franchiseSource(film([], [180547]), 'en')?.name).toBe('Marvel Cinematic Universe')
  })

  it('files the 2002 Spider-Man under Marvel by all of Marvel’s company records', () => {
    const source = franchiseSource(film([[19551, 'Marvel Enterprises'], [326, 'Laura Ziskin Productions'], [5, 'Columbia Pictures']]), 'tr')
    expect(source).toEqual({ kind: 'studio', name: 'Marvel', query: { by: 'companies', ids: [420, 7505, 19551, 13252, 160251, 11106, 108634] } })
    expect(franchiseSource(film([[25, '20th Century Fox'], [160251, 'Marvel Entertainment Group']]), 'tr')?.name).toBe('Marvel')
  })

  it('takes Pixar over Walt Disney Pictures, and an animation studio over Marvel', () => {
    expect(franchiseSource(film([[2, 'Walt Disney Pictures'], [3, 'Pixar']]), 'tr')?.name).toBe('Pixar')
    const spiderVerse = film([[5, 'Columbia Pictures'], [2251, 'Sony Pictures Animation'], [7505, 'Marvel Entertainment']])
    expect(franchiseSource(spiderVerse, 'tr')?.name).toBe('Sony Pictures Animation')
  })

  it('gives no row to a film of broad or unknown companies only', () => {
    expect(franchiseSource(film([[174, 'Warner Bros. Pictures'], [923, 'Legendary Pictures']]), 'tr')).toBeNull()
    expect(franchiseSource(film([[99999, 'Some Film Ltd.']]), 'tr')).toBeNull()
    expect(franchiseSource(film([]), 'tr')).toBeNull()
  })

  it('files a series under its brand channel, all of the brand’s records, and skips broadcast channels', () => {
    expect(franchiseSource(series([[49, 'HBO']]), 'tr')).toEqual({ kind: 'network', name: 'HBO', query: { by: 'networks', ids: [49, 3186, 6783] } })
    expect(franchiseSource(series([[303, 'FOX'], [7380, 'NOW']]), 'tr')).toBeNull()
    expect(franchiseSource(series([[439, 'Kanal D'], [1747, 'BluTV']]), 'tr')?.name).toBe('BluTV')
  })

  it('never reads a universe keyword or a company for a series', () => {
    expect(franchiseSource({ ...series([]), keywordIds: [180547], companies: [{ id: 3, name: 'Pixar' }] }, 'tr')).toBeNull()
  })
})

describe('the lists', () => {
  it('hold no broad record among the brands', () => {
    const broadCompanies = new Set(BROAD_COMPANIES.map((company) => company.id))
    const broadNetworks = new Set(BROAD_NETWORKS.map((network) => network.id))
    expect(FRANCHISE_STUDIOS.flatMap((brand) => brand.ids).filter((id) => broadCompanies.has(id))).toEqual([])
    expect(NETWORK_BRANDS.flatMap((brand) => brand.ids).filter((id) => broadNetworks.has(id))).toEqual([])
  })

  it('ask TMDB for eight records at most, as the main process allows', () => {
    expect(Math.max(...[...FRANCHISE_STUDIOS, ...NETWORK_BRANDS].map((brand) => brand.ids.length))).toBeLessThanOrEqual(8)
  })

  it('file each record under one brand only', () => {
    const studios = FRANCHISE_STUDIOS.flatMap((brand) => brand.ids)
    const networks = NETWORK_BRANDS.flatMap((brand) => brand.ids)
    expect(new Set(studios).size).toBe(studios.length)
    expect(new Set(networks).size).toBe(networks.length)
    expect(new Set(UNIVERSES.map((universe) => universe.keyword)).size).toBe(UNIVERSES.length)
  })
})

describe('franchiseKey', () => {
  it('names a source by what is asked', () => {
    expect(franchiseKey(null)).toBe('')
    expect(franchiseKey({ kind: 'universe', name: 'x', query: { by: 'keyword', id: 180547 } })).toBe('keyword:180547')
    expect(franchiseKey({ kind: 'studio', name: 'x', query: { by: 'companies', ids: [420, 7505] } })).toBe('companies:420|7505')
  })
})
