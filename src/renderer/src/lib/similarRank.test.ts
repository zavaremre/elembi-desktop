import { describe, expect, it } from 'vitest'
import type { TitleFacts, TmdbItem, VodItem } from '@shared/types'
import { catalogueFill, isSimilarCandidate, rankSimilar, similarityScore } from './similarRank'

const ACTION = 28
const ADVENTURE = 12
const SCIFI = 878
const DRAMA = 18
const ANIMATION = 16
const DOCUMENTARY = 99

const item = (id: number, genreIds: number[], year = '2002', rating = 7, kind: TmdbItem['kind'] = 'movie'): TmdbItem => ({
  id,
  kind,
  title: `Film ${id}`,
  overview: '',
  poster: '/p.jpg',
  backdrop: null,
  rating,
  year,
  genres: [],
  genreIds
})

/* Spider-Man (2002): Action, Science Fiction. */
const target = { id: 557, kind: 'movie' as const, genreIds: [ACTION, SCIFI], year: '2002' }

describe('similarityScore', () => {
  const lengths = { recommendations: 10, similar: 10 }
  const nowhere = { recommendation: -1, similar: -1 }

  it('counts TMDB’s recommendations above its similar list, the top of each most', () => {
    const film = item(1, [])
    const recommended = similarityScore(film, target, { recommendation: 0, similar: -1 }, lengths)
    const similar = similarityScore(film, target, { recommendation: -1, similar: 0 }, lengths)
    const lower = similarityScore(film, target, { recommendation: 9, similar: -1 }, lengths)
    expect(recommended).toBeGreaterThan(similar)
    expect(recommended).toBeGreaterThan(lower)
    expect(lower).toBeGreaterThan(similar)
  })

  it('counts shared genres, a near release and a good score', () => {
    const base = similarityScore(item(1, [DRAMA], '1960', 5), target, nowhere, lengths)
    expect(similarityScore(item(1, [ACTION, SCIFI], '1960', 5), target, nowhere, lengths)).toBeGreaterThan(base)
    expect(similarityScore(item(1, [DRAMA], '2004', 5), target, nowhere, lengths)).toBeGreaterThan(base)
    expect(similarityScore(item(1, [DRAMA], '1960', 9), target, nowhere, lengths)).toBeGreaterThan(base)
  })

})

describe('isSimilarCandidate', () => {
  it('turns away a cartoon for a live-action film and a live-action film for a cartoon, recommended or not', () => {
    expect(isSimilarCandidate(item(1, [ACTION, ANIMATION]), target, true)).toBe(false)
    expect(isSimilarCandidate(item(1, [ACTION]), { genreIds: [ANIMATION, ADVENTURE] }, true)).toBe(false)
    expect(isSimilarCandidate(item(1, [ANIMATION, DRAMA]), { genreIds: [ANIMATION, ADVENTURE] }, true)).toBe(true)
  })

  it('turns away a documentary for a fiction film', () => {
    expect(isSimilarCandidate(item(1, [DOCUMENTARY, ADVENTURE]), target, true)).toBe(false)
    expect(isSimilarCandidate(item(1, [DOCUMENTARY]), { genreIds: [DOCUMENTARY] }, true)).toBe(true)
  })

  it('wants a shared genre from a title only in TMDB’s similar list, not from a recommended one', () => {
    expect(isSimilarCandidate(item(1, [DRAMA]), target, false)).toBe(false)
    expect(isSimilarCandidate(item(1, [DRAMA, ACTION]), target, false)).toBe(true)
    expect(isSimilarCandidate(item(1, [DRAMA]), target, true)).toBe(true)
  })
})

describe('rankSimilar', () => {
  it('joins both lists, each title once, recommended and fitting first', () => {
    const recommendations = [item(558, [ACTION, SCIFI]), item(36657, [ACTION, SCIFI, ADVENTURE], '2000')]
    const similar = [item(9999, [DRAMA, ACTION], '1975', 6), item(558, [ACTION, SCIFI])]
    const ranked = rankSimilar(target, recommendations, similar)
    expect(ranked.map((film) => film.id)).toEqual([558, 36657, 9999])
  })

  it('leaves out Zootopia for Iron Man and a similar-only drama for a superhero film', () => {
    const ranked = rankSimilar(target, [item(269149, [ANIMATION, ADVENTURE])], [item(269149, [ANIMATION, ADVENTURE]), item(5, [DRAMA]), item(6, [ACTION])])
    expect(ranked.map((film) => film.id)).toEqual([6])
  })

  it('leaves out the page’s own title and titles of the other kind', () => {
    const ranked = rankSimilar(target, [item(557, [ACTION]), item(1396, [DRAMA], '2008', 9, 'tv')], [item(2, [ACTION])])
    expect(ranked.map((film) => film.id)).toEqual([2])
  })

  it('keeps TMDB’s order between titles of equal score', () => {
    const ranked = rankSimilar({ ...target, genreIds: [], year: null }, [], [item(3, []), item(4, []), item(5, [])].map((film) => ({ ...film, rating: 0 })))
    expect(ranked.map((film) => film.id)).toEqual([3, 4, 5])
  })
})

describe('catalogueFill', () => {
  const vod = (id: number, rating: number | null, kind: VodItem['kind'] = 'vod', adult = false): VodItem => ({
    id,
    kind,
    name: `Film ${id} (2010)`,
    cover: null,
    rating,
    group: 'Aksiyon',
    country: null,
    audio: null,
    added: 0,
    adult
  })
  const facts = new Map<string, TitleFacts>([
    ['vod-1', { poster: null, genres: [ACTION, SCIFI] }],
    ['vod-2', { poster: null, genres: [ACTION] }],
    ['vod-3', { poster: null, genres: [ACTION] }],
    ['vod-4', { poster: null, genres: [ACTION, ANIMATION] }],
    ['vod-5', { poster: null, genres: [DRAMA] }],
    ['series-6', { poster: null, genres: [ACTION, SCIFI] }],
    ['vod-7', { poster: null, genres: [ACTION, SCIFI] }]
  ])
  const pool = [vod(1, 6), vod(2, 7), vod(3, 8), vod(4, 9), vod(5, 9), vod(6, 9, 'series'), vod(7, 9, 'vod', true), vod(8, 9)]

  it('takes the provider’s titles of the same kind and genres, most shared then best rated, no cartoons for a live film', () => {
    expect(catalogueFill(pool, facts, target).map((film) => film.id)).toEqual([1, 3, 2])
  })

  it('takes only cartoons for an animated title', () => {
    expect(catalogueFill(pool, facts, { kind: 'movie', genreIds: [ANIMATION, ACTION] }).map((film) => film.id)).toEqual([4])
  })

  it('reads a series’ TV genres as film genres (Action & Adventure)', () => {
    expect(catalogueFill(pool, facts, { kind: 'tv', genreIds: [10759] }).map((film) => film.id)).toEqual([6])
  })

  it('wants half of the page’s genres, and no documentary for a fiction film (Free Solo for X-Men)', () => {
    const xMen = { kind: 'movie' as const, genreIds: [ADVENTURE, ACTION, SCIFI] }
    const more = new Map<string, TitleFacts>([
      ...facts,
      ['vod-9', { poster: null, genres: [DOCUMENTARY, ADVENTURE, ACTION] }],
      ['vod-10', { poster: null, genres: [ADVENTURE, DRAMA] }]
    ])
    expect(catalogueFill([...pool, vod(9, 9), vod(10, 9)], more, xMen).map((film) => film.id)).toEqual([1])
  })

  it('is empty for a title without genres', () => {
    expect(catalogueFill(pool, facts, { kind: 'movie', genreIds: [] })).toEqual([])
  })
})
