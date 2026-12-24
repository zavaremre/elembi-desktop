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

describe('usePlayerEngine when a new place cannot be opened', () => {
  /* Two dubs and a subtitle, so what the viewer chose can be told from the defaults. */
  const DUBBED: MediaProbe = {
    ...REMUXED,
    subtitles: [{ order: 0, language: 'eng', title: null, codec: 'subrip', text: true }],
    audio: [
      { order: 0, language: 'tur', title: null, codec: 'ac3', channels: 6, playable: false },
      { order: 1, language: 'eng', title: null, codec: 'ac3', channels: 6, playable: false }
    ]
  }

  /** A title playing from its start, with ten minutes of it ready in the element. */
  async function playing() {
    media.probe.mockResolvedValue(DUBBED)
    const hook = setup()
    await waitFor(() => expect(hook.result.current.timeline).not.toBeNull())
    await waitFor(() => expect(hook.result.current.preparing).toBe(false))
    Object.defineProperty(hook.video, 'seekable', { value: { length: 1, start: () => 0, end: () => 600 } })
    media.startHls.mockClear()
    return hook
  }

  afterEach(() => {
    media.probe.mockImplementation(async () => REMUXED)
  })

  it('tries again at the place asked for, with the same audio and subtitle', async () => {
    const { result } = await playing()
    act(() => result.current.setAudioTrack(1))
    await waitFor(() => expect(result.current.audioTrack).toBe(1))
    act(() => result.current.setEmbeddedTrack(0))
    await waitFor(() => expect(result.current.preparing).toBe(false))

    media.startHls.mockRejectedValueOnce(new Error('line busy'))
    act(() => result.current.timeline?.seek(3000))
    await waitFor(() => expect(result.current.error).toBe('line busy'))

    media.startHls.mockClear()
    act(() => result.current.retry())
    await waitFor(() => expect(media.startHls).toHaveBeenCalled())
    expect(media.startHls.mock.calls).toEqual([[REMUXED_URL, 1, 3000, DUBBED.subtitles[0]]])
    await waitFor(() => expect(result.current.timeline?.offset).toBe(3000))
    expect(result.current.error).toBeNull()
    expect(result.current.audioTrack).toBe(1)
    expect(result.current.embeddedTrack).toBe(0)
  })

  it('tries a refused audio switch again with that audio', async () => {
    const { result, video } = await playing()
    video.currentTime = 95
    media.startHls.mockRejectedValueOnce(new Error('line busy'))
    act(() => result.current.setAudioTrack(1))
    await waitFor(() => expect(result.current.error).toBe('line busy'))
    media.startHls.mockClear()
    act(() => result.current.retry())
    await waitFor(() => expect(media.startHls).toHaveBeenCalled())
    expect(media.startHls).toHaveBeenLastCalledWith(REMUXED_URL, 1, 95, null)
  })

  it('tries again where the picture stopped when no place was asked for', async () => {
    const { result, video } = await playing()
    video.currentTime = 95
    act(() => hlsEvents.get('e')?.('e', { fatal: true, type: 'other' }))
    expect(result.current.error).toBe('err.localFailed')
    act(() => result.current.retry())
    await waitFor(() => expect(media.startHls).toHaveBeenCalled())
    expect(media.startHls).toHaveBeenLastCalledWith(REMUXED_URL, 0, 95, null)
  })

  it('takes the failure away once a newer place opens', async () => {
    const { result } = await playing()
    media.startHls.mockRejectedValueOnce(new Error('line busy'))
    iptv.lineUsage.mockResolvedValueOnce({ verdict: 'full', others: 1, max: 1 } as never)
    act(() => result.current.timeline?.seek(3000))
    await waitFor(() => expect(result.current.lineFull).not.toBeNull())
    act(() => result.current.timeline?.seek(3600))
    await waitFor(() => expect(result.current.error).toBeNull())
    expect(result.current.lineFull).toBeNull()
  })

  it('does not take a place from one title to the next', async () => {
    const { result, rerender } = await playing()
    media.startHls.mockRejectedValueOnce(new Error('line busy'))
    act(() => result.current.timeline?.seek(3000))
    await waitFor(() => expect(result.current.error).toBe('line busy'))
    media.startHls.mockClear()
    rerender({ force: false, url: 'http://panel/movie/u/p/2.mkv' })
    await waitFor(() => expect(media.startHls).toHaveBeenCalled())
    expect(media.startHls).toHaveBeenLastCalledWith('http://panel/movie/u/p/2.mkv', 0, 0, null)
  })
})

describe('usePlayerEngine while a new place is on its way', () => {
  /** A title whose next session has been asked for and not come yet. */
  async function goingTo(seconds: number) {
    const hook = setup()
    await waitFor(() => expect(hook.result.current.timeline).not.toBeNull())
    await waitFor(() => expect(hook.result.current.preparing).toBe(false))
    Object.defineProperty(hook.video, 'seekable', { value: { length: 1, start: () => 0, end: () => 600 } })
    media.startHls.mockImplementationOnce(() => new Promise(() => undefined))
    act(() => hook.result.current.timeline?.seek(seconds))
    media.startHls.mockClear()
    return hook
  }

  it('says where the picture is going, then where it is', async () => {
    const { result, video } = await goingTo(3000)
    video.currentTime = 40
    expect(result.current.timeline?.position()).toBe(3000)
    act(() => result.current.timeline?.seek(3010))
    await waitFor(() => expect(result.current.preparing).toBe(false))
    video.currentTime = 5
    expect(result.current.timeline?.position()).toBe(3015)
  })

  it('switches the audio at that place', async () => {
    const { result } = await goingTo(3000)
    act(() => result.current.setAudioTrack(1))
    expect(media.startHls).toHaveBeenLastCalledWith(REMUXED_URL, 1, 3000, null)
    act(() => result.current.setEmbeddedTrack(null))
    await waitFor(() => expect(result.current.preparing).toBe(false))
  })

  it('goes back with a new session, not inside the window about to go', async () => {
    const { result, video } = await goingTo(3000)
    act(() => result.current.timeline?.seek(120))
    expect(video.currentTime).toBe(0)
    expect(media.startHls).toHaveBeenLastCalledWith(REMUXED_URL, 0, 120, null)
    await waitFor(() => expect(result.current.preparing).toBe(false))
  })

  it('jumps inside the window again once the picture is there', async () => {
    const { result, video } = await goingTo(3000)
    act(() => result.current.timeline?.seek(3000))
    await waitFor(() => expect(result.current.timeline?.offset).toBe(3000))
    media.startHls.mockClear()
    act(() => result.current.timeline?.seek(3100))
    expect(video.currentTime).toBe(100)
    expect(media.startHls).not.toHaveBeenCalled()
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
