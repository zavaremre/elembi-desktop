import { describe, expect, it } from 'vitest'
import { recentlyAdded } from './fresh'
import { buildTitleGroups, EACH_ITS_OWN } from './titleGroups'
import type { VodItem } from '@shared/types'

const DAY_MS = 86_400_000

const added = (kind: VodItem['kind'], id: number, daysAgo: number): VodItem => ({
  id,
  kind,
  name: `${kind} ${id}`,
  cover: null,
  rating: null,
  group: '',
  country: null,
  audio: null,
  added: Date.now() - daysAgo * DAY_MS
})
const many = (kind: VodItem['kind'], count: number, daysAgo: number): VodItem[] =>
  Array.from({ length: count }, (_, i) => added(kind, i, daysAgo))

describe('recentlyAdded', () => {
  it('gives films their half of the row even when series are newer', () => {
    const row = recentlyAdded(many('vod', 30, 5), many('series', 30, 1), EACH_ITS_OWN)
    expect(row).toHaveLength(20)
    expect(row.filter((item) => item.kind === 'vod')).toHaveLength(10)
  })

  it('gives everything of the last month for the whole list, newest first', () => {
    const films = [...many('vod', 40, 5), added('vod', 900, 31)]
    const list = recentlyAdded(films, many('series', 30, 1), EACH_ITS_OWN, { limit: Infinity })
    expect(list).toHaveLength(70)
    expect(list[0]?.kind).toBe('series')
    expect(list.some((item) => item.id === 900)).toBe(false)
  })

  it('shows a film added several times once, by its newest copy, and gives its place to the next', () => {
    const film = (id: number, name: string, daysAgo: number): VodItem => ({ ...added('vod', id, daysAgo), name })
    const films = [film(1, 'Örnek (2021)', 3), film(2, 'Örnek 4K (2021)', 1), film(3, 'Örnek (1984)', 2), film(4, 'Başka (2020)', 4)]
    const list = recentlyAdded(films, [], buildTitleGroups(films, new Map()), { limit: 3 })
    expect(list.map((item) => item.id)).toEqual([2, 3, 4])
  })
})
