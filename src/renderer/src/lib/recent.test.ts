import { describe, expect, it } from 'vitest'
import { nowNextAt, recentEntries } from './recent'
import type { Channel, Progress } from '@shared/types'

const channel = (id: number): Channel => ({
  id,
  num: id,
  name: `Kanal ${id}`,
  logo: null,
  group: 'Ulusal',
  epgId: null,
  country: null,
  url: `live/${id}`,
  archive: false
})

const progress = (key: string, updated: number): Progress => ({
  key,
  kind: 'vod',
  id: 1,
  url: 'movie/1.mp4',
  title: key,
  position: 600,
  duration: 6000,
  updated
})

describe('the recent row', () => {
  it('puts channels and half-watched titles in one line, newest first', () => {
    const rows = recentEntries(
      [
        { id: 2, at: 300 },
        { id: 1, at: 100 }
      ],
      [channel(1), channel(2)],
      [progress('vod:a', 200), progress('vod:b', 400)]
    )
    expect(rows.map((row) => row.key)).toEqual(['vod:b', 'live:2', 'vod:a', 'live:1'])
  })

  it('leaves out a channel the catalogue no longer carries', () => {
    const rows = recentEntries([{ id: 9, at: 500 }], [channel(1)], [])
    expect(rows).toEqual([])
  })
})

describe('what a channel shows now', () => {
  const guide = [
    { title: 'Haber', description: '', start: 0, stop: 100 },
    { title: 'Dizi', description: '', start: 100, stop: 200 }
  ]

  it('finds the programme on air, the next one and how far in it is', () => {
    expect(nowNextAt(guide, 25)).toEqual({ now: guide[0], next: guide[1], progress: 0.25 })
  })

  it('has nothing on air past the guide', () => {
    expect(nowNextAt(guide, 250)).toEqual({ now: null, next: null, progress: 0 })
  })
})
