import { makeT } from '@shared/i18n'
import { describe, expect, it } from 'vitest'
import { copyLeftOff, versionQuality, versionRows, versionWords, watchedShare } from './versions'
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

const WORDS = versionWords(makeT('tr'))

describe('versionQuality', () => {
  it('goes by the copy’s name, then by its category', () => {
    expect(versionQuality({ name: 'Örnek 4K (2021)', group: 'HD Filmler' })).toBe('4K')
    expect(versionQuality({ name: 'Örnek (2021)', group: 'UHD Filmler' })).toBe('4K')
    expect(versionQuality({ name: 'Örnek 1080p', group: '' })).toBe('1080p')
    expect(versionQuality({ name: 'Örnek', group: 'TR | Full HD' })).toBe('1080p')
    expect(versionQuality({ name: 'Örnek', group: 'Aksiyon' })).toBeNull()
  })
  it('does not find one inside a word or a year', () => {
    expect(versionQuality({ name: 'Bahdat (1720)', group: 'Shahdag' })).toBeNull()
  })
})

describe('versionRows', () => {
  it('names a copy by its picture and sound', () => {
    const versions = [
      { ...copy(1, 'Dublaj', 'mkv', 'Örnek 4K'), audio: 'dub' as const },
      { ...copy(2, 'Altyazılı', 'mkv', 'Örnek 1080p'), audio: 'sub' as const },
      copy(3, 'Aksiyon')
    ]
    expect(versionRows(versions, WORDS)).toEqual([
      { id: 1, quality: '4K', label: 'Türkçe dublaj' },
      { id: 2, quality: '1080p', label: 'Türkçe altyazı' },
      { id: 3, quality: null, label: 'Standart' }
    ])
  })

  it('says the picture alone when the sound is not known', () => {
    expect(versionRows([copy(1, '', 'mkv', 'Örnek 4K'), copy(2, '')], WORDS)).toEqual([
      { id: 1, quality: '4K', label: '' },
      { id: 2, quality: null, label: 'Standart' }
    ])
  })

  it('reads another language from the category, without showing the category', () => {
    const labels = (versions: VodItem[]): string[] => versionRows(versions, WORDS).map((row) => row.label)
    expect(labels([copy(1, 'KINO DEUTSCH'), copy(2, 'Aksiyon')])).toEqual(['Almanca', 'Standart'])
    expect(labels([copy(1, 'FR | Cinema'), copy(2, 'TR | Aksiyon')])).toEqual(['Fransızca', 'Standart'])
  })

  it('never names a copy by its category', () => {
    const labels = (versions: VodItem[]): string[] => versionRows(versions, WORDS).map((row) => row.label)
    expect(labels([copy(1, 'Paket A'), copy(2, 'Paket B')])).toEqual(['Kopya 1', 'Kopya 2'])
    expect(labels([{ ...copy(1, 'Paket A'), audio: 'dub' }, { ...copy(2, 'Paket B'), audio: 'dub' }, copy(3, 'Paket C')])).toEqual([
      'Türkçe dublaj · Kopya 1',
      'Türkçe dublaj · Kopya 2',
      'Standart'
    ])
  })

  it('goes on to the copies’ own names, their file type and at last a number', () => {
    const labels = (versions: VodItem[]): string[] => versionRows(versions, WORDS).map((row) => row.label)
    expect(labels([copy(1, 'Paket A', 'mkv', 'Örnek'), copy(2, 'Paket A', 'mkv', 'Örnek Uzun')])).toEqual(['Örnek', 'Örnek Uzun'])
    expect(labels([copy(1, 'Paket A', 'mkv'), copy(2, 'Paket A', 'mp4')])).toEqual(['MKV', 'MP4'])
    expect(labels([copy(1, 'Paket A', 'mkv'), copy(2, 'Paket A', 'mkv')])).toEqual(['Kopya 1', 'Kopya 2'])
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
