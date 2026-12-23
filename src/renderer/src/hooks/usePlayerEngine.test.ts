// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MediaProbe } from '@shared/types'
import { usePlayerEngine } from './usePlayerEngine'

/* One translate function for every render, as the real provider gives: the engine's effects depend on it. */
vi.mock('@/i18n', () => {
  const t = (key: string): string => key
  return { useT: () => t, useLang: () => 'tr' }
})
const { destroyHls, hlsEvents, hlsSubtitles } = vi.hoisted(() => ({
  destroyHls: vi.fn(),
  hlsSubtitles: { tracks: [] as { details?: object }[], chosen: vi.fn() },
  hlsEvents: new Map<string, (event: string, data: unknown) => void>()
}))
vi.mock('hls.js', () => {
  class FakeHls {
    static isSupported = (): boolean => true
    static Events = { SUBTITLE_TRACKS_UPDATED: 's', ERROR: 'e', MANIFEST_PARSED: 'm', LEVEL_SWITCHED: 'l', LEVEL_LOADED: 'p', INIT_PTS_FOUND: 'i' }
    static ErrorTypes = { NETWORK_ERROR: 'n', MEDIA_ERROR: 'd' }
    levels = []
    currentLevel = -1
    subtitleTracks = hlsSubtitles.tracks
    get subtitleTrack(): number {
      return this.subtitleTracks.length - 1
    }
    set subtitleTrack(order: number) {
      hlsSubtitles.chosen(order, this.subtitleTracks[order].details)
    }
    loadSource(): void {}
    attachMedia(): void {}
    on(event: string, handler: (event: string, data: unknown) => void): void {
      hlsEvents.set(event, handler)
    }
    once = this.on
    destroy = destroyHls
  }
  return { default: FakeHls }
})

const REMUXED_URL = 'http://panel/movie/u/p/1.mkv'
/* A two-hour file with an AC-3 dub: Chromium cannot play it, so it goes through the local remux. */
const REMUXED: MediaProbe = {
  duration: 7200,
  needsRemux: true,
  video: null,
  subtitles: [],
  audio: [{ order: 0, language: 'tur', title: null, codec: 'ac3', channels: 6, playable: false }]
}

const media = {
  available: vi.fn(async () => true),
  probe: vi.fn(async () => REMUXED),
  startHls: vi.fn(async () => 'blob:playlist'),
  stop: vi.fn(async () => true)
}

const iptv = {
  checkLine: vi.fn(async () => ({ state: 'ok' })),
  lineUsage: vi.fn(async () => ({ verdict: 'unknown', others: null, max: null })),
  ownStream: vi.fn(async () => true)
}

function setup(resumeAt?: number, forceRemux = false) {
  const video = document.createElement('video')
  /* jsdom's track list is not an event target; the engine listens on it for embedded subtitles. */
  Object.defineProperty(video, 'textTracks', { value: Object.assign(new EventTarget(), { length: 0 }) })
  const ref = { current: video }
  const hook = renderHook(
    ({ force, resume, url = REMUXED_URL }: { force: boolean; resume?: number; url?: string }) => usePlayerEngine(ref, url, force, resume),
    { initialProps: { force: forceRemux, resume: resumeAt } as { force: boolean; resume?: number; url?: string } }
  )
  return Object.assign(hook, { video })
}

beforeEach(() => {
  /* jsdom implements no media playback. */
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(async () => undefined)
  Object.assign(window, { elembi: { media, iptv } })
})

afterEach(() => {
  hlsEvents.clear()
  hlsSubtitles.tracks = []
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('usePlayerEngine with a remuxed file', () => {
  it('starts the session at the saved place', async () => {
    setup(1830)
    await waitFor(() => expect(media.startHls).toHaveBeenCalled())
    expect(media.startHls).toHaveBeenCalledWith('http://panel/movie/u/p/1.mkv', 0, 1830, null)
  })

  it('starts from the beginning for a place too early or past the end', async () => {
    setup(6)
    await waitFor(() => expect(media.startHls).toHaveBeenCalled())
    expect(media.startHls).toHaveBeenLastCalledWith(expect.any(String), 0, 0, null)

    media.startHls.mockClear()
    setup(7150)
    await waitFor(() => expect(media.startHls).toHaveBeenCalled())
    expect(media.startHls).toHaveBeenLastCalledWith(expect.any(String), 0, 0, null)
  })

  it('counts from the key frame the picture starts at, not from the place asked for', async () => {
    const { result } = setup(1830)
    await waitFor(() => expect(result.current.timeline?.offset).toBe(1830))
    act(() => hlsEvents.get('i')?.('i', { id: 'main', initPTS: 596.5 * 90_000, timescale: 90_000 }))
    expect(result.current.timeline?.offset).toBeCloseTo(1826.5)
    /* Another playlist's timestamps say nothing about the picture. */
    act(() => hlsEvents.get('i')?.('i', { id: 'audio', initPTS: 0, timescale: 90_000 }))
    expect(result.current.timeline?.offset).toBeCloseTo(1826.5)
  })

  it('never counts from before the start', async () => {
    const { result } = setup()
    await waitFor(() => expect(result.current.timeline?.offset).toBe(0))
    await waitFor(() => expect(hlsEvents.has('i')).toBe(true))
    act(() => hlsEvents.get('i')?.('i', { id: 'main', initPTS: 599.92 * 90_000, timescale: 90_000 }))
    expect(result.current.timeline?.offset).toBe(0)
  })

  it('asks again for a subtitle playlist that came in before the picture had one', async () => {
    hlsSubtitles.tracks = [{ details: {} }]
    setup()
    await waitFor(() => expect(hlsEvents.has('p')).toBe(true))
    act(() => hlsEvents.get('p')?.('p', {}))
    /* With its details gone hls.js loads it now; with them it would wait for the next reading. */
    expect(hlsSubtitles.chosen.mock.calls).toEqual([[0, undefined]])
  })

  it('leaves a subtitle playlist still on its way alone', async () => {
    hlsSubtitles.tracks = [{}]
    setup()
    await waitFor(() => expect(hlsEvents.has('p')).toBe(true))
    act(() => hlsEvents.get('p')?.('p', {}))
    expect(hlsSubtitles.chosen).not.toHaveBeenCalled()
  })

  it('does not restart the title when the audio delay taps the element', async () => {
    const hook = setup(1830)
    await waitFor(() => expect(media.startHls).toHaveBeenCalledTimes(1))
    hook.rerender({ force: true, resume: 1830 })
    await act(async () => undefined)
    expect(media.probe).toHaveBeenCalledTimes(1)
    expect(media.startHls).toHaveBeenCalledTimes(1)
  })

  it('lets go of the local stream before a file the element plays itself', async () => {
    const { result, rerender, video } = setup()
    await waitFor(() => expect(result.current.mode).toBe('remux'))
    await waitFor(() => expect(result.current.preparing).toBe(false))
    destroyHls.mockClear()
    media.probe.mockResolvedValueOnce({ ...REMUXED, needsRemux: false })

    rerender({ force: false, url: 'http://panel/series/u/p/2.mp4' })

    await waitFor(() => expect(video.src).toBe('http://panel/series/u/p/2.mp4'))
    expect(destroyHls).toHaveBeenCalledTimes(1)
  })

  it('shows no error when a newer seek replaces a session still starting', async () => {
    let failFirst: (error: Error) => void = () => undefined
    media.startHls.mockImplementationOnce(() => new Promise((_, reject) => (failFirst = reject)))
    const hook = setup()
    await waitFor(() => expect(media.startHls).toHaveBeenCalledTimes(1))
    act(() => hook.result.current.timeline?.seek(3000))
    await waitFor(() => expect(media.startHls).toHaveBeenCalledTimes(2))
    await act(async () => failFirst(new Error('Oturum iptal edildi')))
    expect(hook.result.current.error).toBeNull()
  })
})

describe('usePlayerEngine on a full line', () => {
  it('says the line is taken when the stream is refused and the kept answer agrees', async () => {
    media.probe.mockRejectedValueOnce(new Error('Server returned 602'))
    iptv.lineUsage.mockResolvedValueOnce({ verdict: 'full', others: 1, max: 1 } as never)
    const hook = setup()
    await waitFor(() => expect(hook.result.current.lineFull).toEqual({ others: 1, max: 1 }))
    expect(hook.result.current.error).toBe('lineFull.body')
    expect(iptv.lineUsage).toHaveBeenCalledWith('afterFailure')
    expect(media.startHls).not.toHaveBeenCalled()
  })

  it('keeps the old fallback when the kept answer does not say full', async () => {
    media.probe.mockRejectedValueOnce(new Error('Server returned 602'))
    const hook = setup()
    await waitFor(() => expect(iptv.lineUsage).toHaveBeenCalled())
    await act(async () => undefined)
    expect(hook.result.current.lineFull).toBeNull()
  })

  it('names our own stream open once the picture shows and closed when the title goes', async () => {
    const hook = setup()
    await waitFor(() => expect(media.startHls).toHaveBeenCalled())
    expect(iptv.ownStream).not.toHaveBeenCalled()
    hook.video.dispatchEvent(new Event('playing'))
    /* Playing again after a pause or a seek is the same connection. */
    hook.video.dispatchEvent(new Event('playing'))
    expect(iptv.ownStream).toHaveBeenCalledTimes(1)
    expect(iptv.ownStream).toHaveBeenLastCalledWith(true)
    hook.unmount()
    expect(iptv.ownStream).toHaveBeenCalledTimes(2)
    expect(iptv.ownStream).toHaveBeenLastCalledWith(false)
  })

  it('names nothing closed for a title that never showed a picture', async () => {
    const hook = setup()
    await waitFor(() => expect(media.startHls).toHaveBeenCalled())
    hook.unmount()
    expect(iptv.ownStream).not.toHaveBeenCalled()
  })
})

describe('usePlayerEngine with a file the element opens itself', () => {
  it('ends on an error card instead of the loader when the element is refused', async () => {
    media.probe.mockRejectedValueOnce(new Error('Server returned 602'))
    const hook = setup()
    await waitFor(() => expect(hook.video.getAttribute('src')).toBe('http://panel/movie/u/p/1.mkv'))
    Object.defineProperty(hook.video, 'error', { value: { code: 4 }, configurable: true })
    hook.video.dispatchEvent(new Event('error'))
    await waitFor(() => expect(hook.result.current.error).toBe('err.streamFailed'))
    expect(hook.result.current.lineFull).toBeNull()
    expect(iptv.checkLine).not.toHaveBeenCalled()
  })

  it('says the line is taken when the kept answer agrees', async () => {
    media.probe.mockRejectedValueOnce(new Error('Server returned 602'))
    const hook = setup()
    await waitFor(() => expect(hook.video.getAttribute('src')).toBe('http://panel/movie/u/p/1.mkv'))
    iptv.lineUsage.mockResolvedValueOnce({ verdict: 'full', others: 1, max: 1 } as never)
    Object.defineProperty(hook.video, 'error', { value: { code: 4 }, configurable: true })
    hook.video.dispatchEvent(new Event('error'))
    await waitFor(() => expect(hook.result.current.lineFull).toEqual({ others: 1, max: 1 }))
    expect(hook.result.current.error).toBe('lineFull.body')
  })
})
