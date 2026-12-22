import { describe, expect, it } from 'vitest'
import { adultGroups, adultIndex, historyWithoutAdult, isAdultFavorite, isAdultProgress, isAdultRecent, withoutAdult } from './adult'
import type { Channel, Progress, VodItem } from '@shared/types'

const channel = (id: number, group: string, adult = false): Channel => ({
  id,
  num: id,
  name: `Kanal ${id}`,
  logo: null,
  group,
  epgId: null,
  country: null,
  url: '',
  archive: false,
  adult
})
const title = (id: number, kind: 'vod' | 'series', name: string, group: string, adult = false): VodItem => ({
  id,
  kind,
  name,
  cover: null,
  rating: null,
  group,
  country: null,
  audio: null,
  added: 0,
  adult
})
const progress = (key: string, kind: Progress['kind'], id: number, name: string, adult?: boolean): Progress => ({
  key,
  kind,
  id,
  url: '',
  title: name,
  position: 10,
  duration: 100,
  updated: 0,
  ...(adult === undefined ? {} : { adult })
})

describe('withoutAdult', () => {
  const items = [title(1, 'vod', 'A', 'Aksiyon'), title(2, 'vod', 'B', 'Erotik', true)]

  it('drops adult entries until confirmed', () => {
    expect(withoutAdult(items, false).map((item) => item.id)).toEqual([1])
  })

  it('keeps everything once confirmed, and the same list when nothing is adult', () => {
    expect(withoutAdult(items, true)).toBe(items)
    const plain = [items[0]]
    expect(withoutAdult(plain, false)).toBe(plain)
  })
})

describe('adultGroups', () => {
  it('names only the categories whose every entry is adult', () => {
    const groups = adultGroups([
      channel(1, 'Ulusal'),
      channel(2, 'Ulusal', true),
      channel(3, 'XXX', true),
      channel(4, 'XXX', true)
    ])
    expect([...groups]).toEqual(['XXX'])
  })
})

describe('adult rows kept by id or name', () => {
  const index = adultIndex({
    channels: [channel(1, 'Ulusal'), channel(2, 'XXX', true)],
    vod: [title(10, 'vod', 'Film', 'Aksiyon'), title(11, 'vod', 'Kırmızı Oda', 'Erotik', true)],
    series: [title(20, 'series', 'Dizi', 'Dram'), title(21, 'series', 'Gece Dizisi', '+18', true)]
  })

  it('reads Continue Watching by its mark, else by the catalogue', () => {
    expect(isAdultProgress(progress('vod:10', 'vod', 10, 'Film', true), index)).toBe(true)
    expect(isAdultProgress(progress('vod:11', 'vod', 11, 'Kırmızı Oda'), index)).toBe(true)
    expect(isAdultProgress(progress('vod:10', 'vod', 10, 'Film'), index)).toBe(false)
    expect(isAdultProgress(progress('series:900', 'series', 900, 'Gece Dizisi'), index)).toBe(true)
    expect(isAdultProgress(progress('series:901', 'series', 901, 'Dizi'), index)).toBe(false)
    expect(isAdultProgress(progress('live:2', 'live', 2, 'Kanal 2'), index)).toBe(true)
  })

  it('reads favourites and recent channels by id', () => {
    expect(isAdultFavorite({ kind: 'live', id: 2 }, index)).toBe(true)
    expect(isAdultFavorite({ kind: 'vod', id: 11 }, index)).toBe(true)
    expect(isAdultFavorite({ kind: 'series', id: 21 }, index)).toBe(true)
    expect(isAdultFavorite({ kind: 'series', id: 20 }, index)).toBe(false)
    expect(isAdultFavorite({ kind: 'tmdb-movie', id: 11 }, index)).toBe(false)
    expect(isAdultRecent({ id: 2, at: 0 }, index)).toBe(true)
    expect(isAdultRecent({ id: 1, at: 0 }, index)).toBe(false)
  })

  it('leaves adult titles and channels out of what was watched until confirmed', () => {
    const history = {
      titles: [progress('vod:11', 'vod', 11, 'Kırmızı Oda'), progress('vod:10', 'vod', 10, 'Film')],
      channels: [{ id: 2, at: 0 }, { id: 1, at: 0 }]
    }
    const shown = historyWithoutAdult(history, index, false)
    expect(shown.titles.map((item) => item.key)).toEqual(['vod:10'])
    expect(shown.channels.map((entry) => entry.id)).toEqual([1])
    expect(historyWithoutAdult(history, index, true)).toBe(history)
  })
})
