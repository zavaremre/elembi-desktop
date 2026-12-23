// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LineUsage } from '@shared/lineUsage'
import type { Channel, Progress, VodItem } from '@shared/types'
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

const channel = (id: number): Channel => ({
  id,
  num: id,
  name: `Kanal ${id}`,
  logo: null,
  group: 'Grup',
  epgId: null,
  country: null,
  url: `https://panel.example/live/${id}.m3u8`,
  archive: false
})

describe('a channel in the Live TV preview', () => {
  const lineUsage = vi.fn<() => Promise<LineUsage | null>>()
  const saveRecentChannel = vi.fn(async () => [])

  beforeEach(() => {
    lineUsage.mockReset().mockResolvedValue(null)
    saveRecentChannel.mockClear()
    vi.stubGlobal('elembi', {
      store: { progress: async () => [], recentChannels: async () => [], saveRecentChannel },
      iptv: { lineUsage }
    })
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('plays in its frame and is not kept as recent yet', async () => {
    const playback = await player()
    await act(async () => playback.current.previewChannel(channel(1)))
    expect(playback.current).toMatchObject({ mode: 'preview', target: { id: 1 } })
    expect(saveRecentChannel).not.toHaveBeenCalled()
  })

  it('goes to full and back on the same stream, and is kept as recent once', async () => {
    const playback = await player()
    await act(async () => playback.current.previewChannel(channel(1)))
    const opened = playback.current.target
    await act(async () => playback.current.playChannel(channel(1)))
    expect(playback.current.mode).toBe('full')
    act(() => playback.current.setMode('preview'))
    act(() => playback.current.setMode('mini'))
    await act(async () => playback.current.previewChannel(channel(1)))
    expect(playback.current.mode).toBe('preview')
    expect(playback.current.target).toBe(opened)
    expect(lineUsage).toHaveBeenCalledTimes(1)
    expect(saveRecentChannel).toHaveBeenCalledTimes(1)
  })

  it('is kept as recent by the button that only changes the mode', async () => {
    const playback = await player()
    await act(async () => playback.current.previewChannel(channel(1)))
    act(() => playback.current.setMode('full'))
    expect(saveRecentChannel).toHaveBeenCalledWith(1)
  })

  it('says in its own frame that the line is taken, and opens only when asked', async () => {
    lineUsage.mockResolvedValue({ verdict: 'full', others: 1, max: 1 })
    const playback = await player()
    await act(async () => playback.current.previewChannel(channel(1)))
    expect(playback.current.target).toBeNull()
    expect(playback.current.previewFull).toEqual({ channelId: 1, others: 1, max: 1 })
    expect(playback.current.lineFull).toBeNull()
    act(() => playback.current.tryAnyway())
    expect(playback.current).toMatchObject({ mode: 'preview', target: { id: 1 }, previewFull: null })
  })

  it('ends when the page is left, even before it opened', async () => {
    const playback = await player()
    await act(async () => playback.current.previewChannel(channel(1)))
    act(() => playback.current.closePreview())
    expect(playback.current.target).toBeNull()

    await act(async () => {
      playback.current.previewChannel(channel(2))
      playback.current.closePreview()
    })
    expect(playback.current.target).toBeNull()
  })

  it('leaves the small window alone when the page is left', async () => {
    const playback = await player()
    await act(async () => playback.current.playChannel(channel(1)))
    act(() => playback.current.setMode('mini'))
    act(() => playback.current.closePreview())
    expect(playback.current).toMatchObject({ mode: 'mini', target: { id: 1 } })
  })
})
