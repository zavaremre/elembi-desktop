import { describe, expect, it } from 'vitest'
import { GENRE_RAIL_MIN, TV_MOVIE_GENRE, buildGenreRails, titleKey } from './genreRails'
import { EACH_ITS_OWN, buildTitleGroups } from './titleGroups'
import type { Genre, TitleFacts, VodItem } from '@shared/types'

const DRAMA = 18
const COMEDY = 35
const GENRES: Genre[] = [
  { id: DRAMA, name: 'Dram', kind: 'movie' },
  { id: COMEDY, name: 'Komedi', kind: 'movie' },
  { id: TV_MOVIE_GENRE, name: 'TV film', kind: 'movie' }
]

const film = (id: number, name = `Film ${id} (2020)`): VodItem => ({
  id,
  kind: 'vod',
  name,
  cover: null,
  rating: null,
  group: 'Paket A',
  country: null,
  audio: null,
  added: id
})
const films = (from: number, count: number): VodItem[] => Array.from({ length: count }, (_, i) => film(from + i))

/** Every film with the same genres. */
const all = (items: VodItem[], genres: number[]): Map<string, TitleFacts> =>
  new Map(items.map((item) => [titleKey(item), { poster: null, genres }]))

describe('buildGenreRails', () => {
  it('shows a title in the first row it fits and leaves a short row out', () => {
    const items = films(1, GENRE_RAIL_MIN)
    const rails = buildGenreRails(GENRES, items, all(items, [DRAMA, COMEDY, TV_MOVIE_GENRE]), EACH_ITS_OWN)
    expect(rails.map((rail) => rail.genre.id)).toEqual([DRAMA])
  })

  it('shows a film once, by its best placed copy, and does not count copies towards a full row', () => {
    const copies = [film(1, 'Örnek (2021)'), film(2, 'Örnek 4K (2021)'), film(3, 'Örnek (1984)')]
    const items = [...copies, ...films(10, GENRE_RAIL_MIN - 2)]
    const facts = all(items, [DRAMA])
    const [row] = buildGenreRails(GENRES, items, facts, buildTitleGroups(items, new Map()))
    expect(row.items.map((item) => item.id)).toEqual([1, 3, ...films(10, GENRE_RAIL_MIN - 2).map((item) => item.id)])
    const short = items.slice(0, -1)
    expect(buildGenreRails(GENRES, short, facts, buildTitleGroups(short, new Map()))).toEqual([])
  })

  it('does not show a film’s other copy in the row below', () => {
    const items = [film(1, 'Örnek (2021)'), film(2, 'Örnek 4K (2021)'), ...films(10, 20)]
    const facts = new Map([
      ...all(items.slice(2, 11), [DRAMA]),
      ...all(items.slice(11), [COMEDY]),
      ...all([items[0]], [DRAMA]),
      ...all([items[1]], [COMEDY])
    ])
    const rails = buildGenreRails(GENRES, items, facts, buildTitleGroups(items, new Map()))
    expect(rails.map((rail) => rail.items.some((item) => item.id <= 2))).toEqual([true, false])
  })
})
