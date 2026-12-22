import { describe, expect, it } from 'vitest'
import { copyLeftOff, versionCards, watchedShare } from './versions'
import type { Progress, VodItem } from '@shared/types'

const copy = (id: number, group: string, containerExt?: string, name = 'Örnek (2021)'): VodItem => ({
  id,
  kind: 'vod',
  name,
  cover: null,
  rating: null,
  group,
  country: null,
  audio: null,
  added: 0,
  containerExt
})

const watched = (id: number, position: number, updated: number): Progress => ({
  key: `vod:${id}`,
  kind: 'vod',
  id,
  url: '',
  title: '',
  position,
  duration: 100,
  updated
})

describe('versionCards', () => {
  it('names a copy after its category, with its file type under it', () => {
    expect(versionCards([copy(1, 'Paket A', 'mkv'), copy(2, 'Paket B')], 'Sürüm')).toEqual([
      { id: 1, label: 'Paket A', sub: 'MKV' },
      { id: 2, label: 'Paket B', sub: '' }
    ])
  })

  it('goes by the file type without a category, and says so only once', () => {
    expect(versionCards([copy(1, ' ', 'mp4'), copy(2, '')], 'Sürüm')).toEqual([
      { id: 1, label: 'MP4', sub: '' },
      { id: 2, label: 'Sürüm', sub: '' }
    ])
  })

  it('adds the copies’ own names where one category holds two of them', () => {
    const versions = [copy(1, 'Paket A', 'mkv', 'Örnek (2021)'), copy(2, 'Paket A', 'mkv', 'Örnek 4K (2021)'), copy(3, 'Paket B', 'mkv')]
    expect(versionCards(versions, 'Sürüm').map((card) => card.sub)).toEqual(['Örnek (2021) · MKV', 'Örnek 4K (2021) · MKV', 'MKV'])
  })
})

describe('copyLeftOff', () => {
  const versions = [copy(1, 'Paket A'), copy(2, 'Paket B'), copy(3, 'Paket C')]

  it('is the copy left half way, though the card opened another', () => {
    expect(copyLeftOff(versions, [watched(2, 40, 5)])?.id).toBe(2)
  })
  it('is the last one watched when several were left', () => {
    expect(copyLeftOff(versions, [watched(2, 40, 5), watched(3, 10, 9)])?.id).toBe(3)
  })
  it('is none when nothing was started or all was seen', () => {
    expect(copyLeftOff(versions, [])).toBeNull()
    expect(copyLeftOff(versions, [watched(1, 97, 5)])).toBeNull()
  })
  it('does not take an episode for a series’ copy', () => {
    const series: VodItem = { ...copy(2, 'Paket A'), kind: 'series' }
    expect(copyLeftOff([series], [watched(2, 40, 5)])).toBeNull()
  })
})

describe('watchedShare', () => {
  it('is nothing without a film, a row or a length', () => {
    expect(watchedShare(null, [])).toBe(0)
    expect(watchedShare(copy(1, ''), [])).toBe(0)
    expect(watchedShare(copy(1, ''), [{ ...watched(1, 10, 1), duration: 0 }])).toBe(0)
    expect(watchedShare(copy(1, ''), [watched(1, 25, 1)])).toBe(0.25)
  })
})
