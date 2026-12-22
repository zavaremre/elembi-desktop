import { describe, expect, it } from 'vitest'
import { makeT } from '@/i18n'
import { homeListView, isHomeList, type HomeListSources } from './homeLists'
import { EACH_ITS_OWN } from './titleGroups'
import type { TrendingPerson, VodItem } from '@shared/types'

const title = (kind: VodItem['kind'], id: number): VodItem => ({
  id,
  kind,
  name: `${kind} ${id}`,
  cover: null,
  rating: null,
  group: 'Dram',
  country: null,
  audio: null,
  added: Date.now() - id * 1000
})
const person: TrendingPerson = { id: 1, name: 'Bir Oyuncu', profile: null, titles: [] }
const sources = (over: Partial<HomeListSources> = {}): HomeListSources => ({
  watched: [],
  isHistoryKept: true,
  platforms: [{ key: 'netflix', name: 'Netflix', count: 12, categories: ['NETFLIX'], logo: null }],
  vod: [title('vod', 1), title('vod', 3)],
  series: [title('series', 2)],
  groups: EACH_ITS_OWN,
  people: [person],
  ...over
})
const t = makeT('tr')

describe('homeListView', () => {
  it('knows its own lists from the other collections', () => {
    expect(isHomeList('history')).toBe(true)
    expect(isHomeList('top-rated')).toBe(false)
    expect(isHomeList(null)).toBe(false)
  })

  it('lists the series the provider updated, without films', () => {
    const view = homeListView('new-episodes', sources(), t)
    expect(view).toMatchObject({ kind: 'provider', title: 'Yeni bölümler', note: 'added', isMixed: false })
    expect(view.items).toHaveLength(1)
  })

  it('lists films and series together under what is new, newest first', () => {
    const view = homeListView('new-titles', sources(), t)
    expect(view).toMatchObject({ kind: 'provider', isMixed: true })
    expect(view.kind === 'provider' && view.items.map((item) => item.id)).toEqual([1, 2, 3])
  })

  it('lists the platforms and the people it was given', () => {
    expect(homeListView('platforms', sources(), t)).toMatchObject({ kind: 'platforms', meta: '1 platform' })
    expect(homeListView('people', sources(), t).items).toEqual([person])
  })

  it('says why the history is empty: nothing watched yet, or none kept', () => {
    expect(homeListView('history', sources(), t).empty).toContain('Henüz bir şey izlemedin')
    expect(homeListView('history', sources({ isHistoryKept: false }), t).empty).toContain('kapalı')
  })
})
