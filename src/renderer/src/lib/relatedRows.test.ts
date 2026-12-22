import { describe, expect, it } from 'vitest'
import type { TmdbItem, VodItem } from '@shared/types'
import { buildProviderIndex } from './providerIndex'
import { ROW_MAX, ROW_MIN, SIMILAR_TARGET, buildRelatedRows, type RelatedInput, type RelatedRow } from './relatedRows'

const film = (id: number, title = `Film ${id}`, year = '2010', extra: Partial<TmdbItem> = {}): TmdbItem => ({
  id,
  kind: 'movie',
  title,
  overview: '',
  poster: '/p.jpg',
  backdrop: null,
  rating: 7,
  year,
  genres: [],
  ...extra
})
const vod = (id: number, name: string, group = 'Disney+ Filmleri'): VodItem => ({
  id,
  kind: 'vod',
  name,
  cover: null,
  rating: 7,
  group,
  country: null,
  audio: null,
  added: 0
})

/* A provider with a film per TMDB id: "Film <id> (2010)", so providerKeyOf finds it by name. */
const keyOf = (item: VodItem): string => `${item.kind}:${item.name}`
const providerKey = (item: TmdbItem): string => keyOf(vod(item.id, `${item.title} (${item.year})`))

const input = (patch: Partial<RelatedInput>): RelatedInput => ({
  current: { id: 1, kind: 'movie' },
  ownKey: providerKey(film(1)),
  collection: { items: [], nextId: null },
  person: [],
  franchise: [],
  category: [],
  similar: [],
  fill: [],
  isPlayable: () => true,
  keyOf,
  providerKeyOf: providerKey,
  ...patch
})

const ids = (rows: RelatedRow[]): Record<string, (number | string)[]> =>
  Object.fromEntries(rows.map((row) => [row.kind, row.cards.map((card) => (card.source === 'tmdb' ? card.item.id : `vod${card.item.id}`))]))

describe('buildRelatedRows', () => {
  it('builds the rows in order: series, person, franchise, category, similar', () => {
    const rows = buildRelatedRows(
      input({
        collection: { items: [film(2)], nextId: 2 },
        person: [film(3)],
        franchise: [film(4), film(5), film(6)],
        category: [vod(70, 'Coco (2017)'), vod(71, 'Moana (2016)'), vod(72, 'Frozen (2013)')],
        similar: [film(8)]
      })
    )
    expect(rows.map((row) => row.kind)).toEqual(['collection', 'person', 'franchise', 'category', 'similar'])
    expect(ids(rows)).toEqual({ collection: [2], person: [3], franchise: [4, 5, 6], category: ['vod70', 'vod71', 'vod72'], similar: [8] })
  })

  it('shows each title in the first row it fits only, and never the page’s own', () => {
    const rows = buildRelatedRows(
      input({
        collection: { items: [film(2)], nextId: null },
        person: [film(1), film(2), film(3)],
        franchise: [film(2), film(3), film(4), film(5), film(6)],
        similar: [film(3), film(4), film(7)]
      })
    )
    expect(ids(rows)).toEqual({ collection: [2], person: [3], franchise: [4, 5, 6], similar: [7] })
  })

  it('joins a TMDB title to its provider card: a category entry already shown as a TMDB title is not repeated', () => {
    const rows = buildRelatedRows(
      input({
        person: [film(3)],
        category: [vod(30, 'Film 3 (2010)'), vod(31, 'Coco (2017)'), vod(32, 'Moana (2016)'), vod(33, 'Frozen (2013)')],
        similar: [film(40, 'Coco', '2017')]
      })
    )
    expect(ids(rows)).toEqual({ person: [3], category: ['vod31', 'vod32', 'vod33'] })
  })

  it('leaves out a franchise or category row of fewer than three, and gives its titles to the rows after it', () => {
    const rows = buildRelatedRows(
      input({
        franchise: [film(4), film(5)],
        category: [vod(70, 'Coco (2017)'), vod(71, 'Moana (2016)')],
        similar: [film(4)],
        fill: [vod(70, 'Coco (2017)')]
      })
    )
    expect(ROW_MIN).toBe(3)
    expect(ids(rows)).toEqual({ similar: [4, 'vod70'] })
  })

  it('offers only what the provider has, and only the page’s kind', () => {
    const rows = buildRelatedRows(
      input({ person: [film(2), film(3), { ...film(4), kind: 'tv' }], isPlayable: (item) => item.id !== 2 })
    )
    expect(ids(rows)).toEqual({ person: [3] })
  })

  it('marks the series’ next film', () => {
    const [row] = buildRelatedRows(input({ collection: { items: [film(3), film(2)], nextId: 3 } }))
    expect(row.cards.map((card) => card.source === 'tmdb' && card.next)).toEqual([true, false])
  })

  it('holds twenty at most', () => {
    const rows = buildRelatedRows(input({ person: Array.from({ length: 30 }, (_, i) => film(i + 10)) }))
    expect(rows[0].cards).toHaveLength(ROW_MAX)
  })

  it('tops the similar row up from the catalogue when TMDB gives too few, and only then', () => {
    const fill = Array.from({ length: 20 }, (_, i) => vod(100 + i, `Fill ${i} (2001)`))
    const few = buildRelatedRows(input({ similar: [film(2), film(3)], fill }))
    expect(few[0].cards).toHaveLength(SIMILAR_TARGET)
    expect(few[0].cards.slice(0, 2).map((card) => card.source)).toEqual(['tmdb', 'tmdb'])
    const many = buildRelatedRows(input({ similar: Array.from({ length: 15 }, (_, i) => film(i + 10)), fill }))
    expect(many[0].cards.every((card) => card.source === 'tmdb')).toBe(true)
    expect(buildRelatedRows(input({ fill }))[0].cards).toHaveLength(SIMILAR_TARGET)
  })

  it('finds the director’s films in English under the Turkish names the panel uses', () => {
    const entry = (id: number, name: string): VodItem => ({ ...vod(id, name), group: 'Yabancı Filmler' })
    const index = buildProviderIndex([entry(1, 'TR: Yıldızlararası (2014)'), entry(2, 'TR: Başlangıç (2010)'), entry(3, 'TR: Oppenheimer (2023)')])
    const nolan = (id: number, title: string, year: string, catalogueTitle?: string): TmdbItem =>
      film(id, title, year, { originalTitle: title, catalogueTitle })
    const run = (person: TmdbItem[]): number[] =>
      buildRelatedRows(input({ current: { id: 0, kind: 'movie' }, ownKey: null, person, isPlayable: index.has, providerKeyOf: () => null })).flatMap(
        (row) => row.cards.map((card) => card.item.id)
      )
    expect(run([nolan(157336, 'Interstellar', '2014'), nolan(27205, 'Inception', '2010'), nolan(872585, 'Oppenheimer', '2023')])).toEqual([872585])
    expect(
      run([
        nolan(157336, 'Interstellar', '2014', 'Yıldızlararası'),
        nolan(27205, 'Inception', '2010', 'Başlangıç'),
        nolan(872585, 'Oppenheimer', '2023')
      ])
    ).toEqual([157336, 27205, 872585])
  })
})
