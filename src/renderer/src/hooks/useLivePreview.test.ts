// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Channel } from '@shared/types'
import { PREVIEW_SETTLE_MS, useLivePreview, type LivePreview } from './useLivePreview'
import { usePlayback, type Playback } from './usePlayback'

const channel = (id: number): Channel => ({
  id,
  num: id,
  name: `Kanal ${id}`,
  logo: null,
  group: 'Ulusal',
  epgId: null,
  country: null,
  url: `https://panel.example/live/${id}.ts`,
  archive: false
})

const [first, second] = [channel(1), channel(2)]

interface Page {
  playback: Playback
  preview: LivePreview
}

/** Every address the one player was given, in order: what the panel would see opened. */
let opened: string[] = []
let recent: number[] = []

interface Shown {
  result: { readonly current: Page }
  playback: { current: Playback }
  unmount: () => void
}

/** The page over the app's one playback, as App renders it. */
function page(): Shown {
  const playbackHook = renderHook(() => {
    const playback = usePlayback()
    const url = playback.target?.url
    if (url && opened.at(-1) !== url) opened.push(url)
    if (!url && opened.at(-1) !== '-') opened.push('-')
    return playback
  })
  const pageHook = renderHook(({ playback }) => useLivePreview(playback, playback.playChannel), {
    initialProps: { playback: playbackHook.result.current }
  })
  return {
    result: {
      get current() {
        pageHook.rerender({ playback: playbackHook.result.current })
        return { playback: playbackHook.result.current, preview: pageHook.result.current }
      }
    },
    playback: playbackHook.result,
    unmount: pageHook.unmount
  }
}

/** Does what a click does: acts on the page as it was last drawn. */
function run(result: Shown['result'], action: (page: Page) => void): void {
  const drawn = result.current
  act(() => action(drawn))
}

const wait = (ms: number): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const streams = (): string[] => opened.filter((url) => url !== '-')

describe('useLivePreview', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    opened = []
    recent = []
    vi.stubGlobal('elembi', {
      store: {
        progress: async () => [],
        recentChannels: async () => [],
        saveRecentChannel: async (id: number) => {
          recent.push(id)
          return []
        }
      },
      iptv: { lineUsage: async () => null }
    })
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('opens nothing on its own', async () => {
    const { result } = page()
    await wait(5000)
    expect(streams()).toEqual([])
    expect(result.current.preview.waitingId).toBeNull()
  })

  it('opens one stream for a click through five channels, the last one', async () => {
    const { result } = page()
    for (const id of [1, 2, 3, 4, 5]) {
      run(result, ({ preview }) => preview.pick(channel(id)))
      await wait(200)
    }
    expect(streams()).toEqual([])
    expect(result.current.preview.waitingId).toBe(5)
    await wait(PREVIEW_SETTLE_MS)
    expect(streams()).toEqual([channel(5).url])
    expect(result.current.playback.mode).toBe('preview')
    expect(result.current.preview.waitingId).toBeNull()
  })

  it('closes the channel that plays at once, half a second before the next one opens', async () => {
    const { result } = page()
    run(result, ({ preview }) => preview.pick(first))
    await wait(PREVIEW_SETTLE_MS)
    run(result, ({ preview }) => preview.pick(second))
    expect(result.current.playback.target).toBeNull()
    await wait(PREVIEW_SETTLE_MS - 1)
    expect(streams()).toEqual([first.url])
    await wait(1)
    expect(streams()).toEqual([first.url, second.url])
  })

  it('goes to full view and back on the same stream, and only then counts the channel as watched', async () => {
    const { result } = page()
    run(result, ({ preview }) => preview.pick(first))
    await wait(PREVIEW_SETTLE_MS)
    expect(recent).toEqual([])
    run(result, ({ preview }) => preview.watch(first))
    await wait(0)
    expect(result.current.playback.mode).toBe('full')
    run(result, ({ playback }) => playback.setMode('preview'))
    expect(opened.filter((url) => url === first.url)).toHaveLength(1)
    expect(opened.at(-1)).toBe(first.url)
    expect(recent).toEqual([first.id])
  })

  it('does nothing more for a click on the channel that already plays in the frame', async () => {
    const { result } = page()
    run(result, ({ preview }) => preview.pick(first))
    await wait(PREVIEW_SETTLE_MS)
    run(result, ({ preview }) => preview.pick(first))
    await wait(PREVIEW_SETTLE_MS)
    expect(opened).toEqual(['-', first.url])
  })

  it('opens a double-clicked channel once, in full', async () => {
    const { result } = page()
    run(result, ({ preview }) => preview.pick(first))
    await wait(80)
    run(result, ({ preview }) => preview.pick(first))
    run(result, ({ preview }) => preview.watch(first))
    await wait(PREVIEW_SETTLE_MS)
    expect(streams()).toEqual([first.url])
    expect(result.current.playback.mode).toBe('full')
    expect(result.current.preview.waitingId).toBeNull()
  })

  it('leaves the small window playing until a channel is picked, then takes its place', async () => {
    const { result } = page()
    run(result, ({ playback }) => playback.playChannel(first))
    await wait(0)
    run(result, ({ playback }) => playback.setMode('mini'))
    await wait(5000)
    expect(result.current.playback).toMatchObject({ mode: 'mini', target: { id: first.id } })
    run(result, ({ preview }) => preview.pick(second))
    expect(result.current.playback.target).toBeNull()
    await wait(PREVIEW_SETTLE_MS)
    expect(streams()).toEqual([first.url, second.url])
  })

  it('takes the small window’s own channel into the frame without opening it again', async () => {
    const { result } = page()
    run(result, ({ playback }) => playback.playChannel(first))
    await wait(0)
    run(result, ({ playback }) => playback.setMode('mini'))
    run(result, ({ preview }) => preview.pick(first))
    await wait(PREVIEW_SETTLE_MS)
    expect(result.current.playback.mode).toBe('preview')
    expect(streams()).toEqual([first.url])
  })

  it('ends the preview, or calls off one still settling, when the page is left', async () => {
    const playing = page()
    run(playing.result, ({ preview }) => preview.pick(first))
    await wait(PREVIEW_SETTLE_MS)
    act(() => playing.unmount())
    expect(opened.at(-1)).toBe('-')

    opened = []
    const settling = page()
    run(settling.result, ({ preview }) => preview.pick(second))
    await wait(100)
    act(() => settling.unmount())
    await wait(5000)
    expect(streams()).toEqual([])
  })

  it('leaves the small window alone when the page is left', async () => {
    const { result, playback, unmount } = page()
    run(result, ({ playback }) => playback.playChannel(first))
    await wait(0)
    run(result, ({ playback }) => playback.setMode('mini'))
    act(() => unmount())
    expect(playback.current.target?.id).toBe(first.id)
  })
})
