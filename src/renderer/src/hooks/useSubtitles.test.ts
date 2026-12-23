// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LOCAL_TRACK_ID, useSubtitles } from './useSubtitles'

const VTT = 'WEBVTT\n\n00:00:10.000 --> 00:00:12.000\nHello'
const openLocal = vi.fn()
const sync = vi.fn(async () => ({ delay: 0 }))
let written: Blob[] = []

beforeEach(() => {
  written = []
  openLocal.mockReset().mockResolvedValue({ label: 'mine.srt', vtt: VTT })
  sync.mockReset().mockResolvedValue({ delay: 0 })
  vi.stubGlobal('elembi', { subs: { sync, saveSync: vi.fn(async () => true), openLocal } })
  URL.createObjectURL = vi.fn((blob: Blob) => {
    written.push(blob)
    return `blob:${written.length}`
  }) as typeof URL.createObjectURL
  URL.revokeObjectURL = vi.fn()
  /* jsdom's track element carries no track. */
  Object.defineProperty(HTMLTrackElement.prototype, 'track', {
    configurable: true,
    get(this: { fakeTrack?: EventTarget }) {
      this.fakeTrack ??= Object.assign(new EventTarget(), { mode: 'disabled', cues: null, activeCues: null })
      return this.fakeTrack
    }
  })
})
afterEach(() => {
  cleanup()
  Reflect.deleteProperty(HTMLTrackElement.prototype, 'track')
  vi.unstubAllGlobals()
})

function setup(offset = 0) {
  const video = document.createElement('video')
  const ref = { current: video }
  const hook = renderHook(({ at }) => useSubtitles(ref, 'vod:1', at), { initialProps: { at: offset } })
  return Object.assign(hook, {
    video,
    load: () => act(async () => hook.result.current.loadLocal()),
    timing: async () => (await written[written.length - 1].text()).match(/\d.* --> .*/)?.[0]
  })
}

describe('useSubtitles', () => {
  it('puts the file on the picture as a hidden track of its own', async () => {
    const player = setup()
    await player.load()
    expect(player.result.current.active).toBe('mine.srt')
    const track = player.video.querySelector('track')
    expect(track?.id).toBe(LOCAL_TRACK_ID)
    expect(track?.track.mode).toBe('hidden')
    expect(await player.timing()).toBe('00:00:10.000 --> 00:00:12.000')
  })

  it('times it again for a delay and for a stream that starts further on, one track at a time', async () => {
    const player = setup()
    await player.load()
    act(() => player.result.current.delay.nudge(0.25))
    expect(await player.timing()).toBe('00:00:10.250 --> 00:00:12.250')
    player.rerender({ at: 5 })
    expect(await player.timing()).toBe('00:00:05.250 --> 00:00:07.250')
    expect(player.video.querySelectorAll('track')).toHaveLength(1)
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  })

  it('shows the line under a paused picture as soon as the file is read', async () => {
    const player = setup()
    await player.load()
    const node = player.video.querySelector('track')
    if (!node) throw new Error('no track')
    Object.assign(node.track, { cues: [{ startTime: 10, endTime: 12, text: 'Hello' }] })
    player.video.currentTime = 11
    act(() => void node.dispatchEvent(new Event('load')))
    expect(player.result.current.cues).toEqual(['Hello'])
  })

  it('takes the file and its line off the picture', async () => {
    const player = setup()
    await player.load()
    act(() => player.result.current.clear())
    expect(player.result.current).toMatchObject({ active: null, cues: [] })
    expect(player.video.querySelector('track')).toBeNull()
  })

  it('says why a file did not open, and nothing where the viewer changed their mind', async () => {
    const player = setup()
    openLocal.mockRejectedValueOnce(new Error('not a subtitle'))
    await player.load()
    expect(player.result.current).toMatchObject({ error: 'not a subtitle', busy: false, active: null })
    openLocal.mockResolvedValueOnce(null)
    await player.load()
    expect(player.result.current).toMatchObject({ error: null, busy: false, active: null })
  })
})
