// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Progress, VodItem } from '@shared/types'
import { usePlayback, type Playback } from './usePlayback'

const film: VodItem = {
  id: 7,
  kind: 'vod',
  name: 'Uzak Kıyı (2019)',
  cover: null,
  rating: null,
  group: 'Paket A',
  country: null,
  audio: null,
  added: 0,
  url: 'https://panel.example/movie/7.mp4'
}
const watched = (patch: Partial<Progress>): Progress => ({
  key: 'vod:7',
  kind: 'vod',
  id: 7,
  url: 'https://panel.example/movie/7.mp4',
  title: 'Uzak Kıyı (2019)',
  sub: 'Paket A',
  image: null,
  position: 30,
  duration: 100,
  updated: 0,
  ...patch
})

async function player(): Promise<{ current: Playback }> {
  const { result } = renderHook(() => usePlayback())
  await act(async () => undefined)
  return result
}

describe('the line under what plays', () => {
  beforeEach(() => {
    vi.stubGlobal('elembi', {
      store: { progress: async () => [], recentChannels: async () => [] },
      iptv: { lineUsage: async () => null }
    })
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('is a film’s year, not the category the provider files it in', async () => {
    const playback = await player()
    await act(() => playback.current.playVod(film))
    expect(playback.current.target).toMatchObject({ key: 'vod:7', sub: '2019' })
  })

  it('is the year too for a film kept with its category by an earlier version', async () => {
    const playback = await player()
    await act(async () => playback.current.playProgress(watched({})))
    expect(playback.current.target).toMatchObject({ sub: '2019', resumeAt: 30 })
  })

  it('stays the episode for a series', async () => {
    const playback = await player()
    await act(async () => playback.current.playProgress(watched({ key: 'series:9', kind: 'series', sub: 'S1 B2 · Köprü' })))
    expect(playback.current.target?.sub).toBe('S1 B2 · Köprü')
  })
})
