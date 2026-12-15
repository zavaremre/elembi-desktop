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
vi.mock('hls.js', () => {
  class FakeHls {
    static isSupported = (): boolean => true
    static Events = { SUBTITLE_TRACKS_UPDATED: 's', ERROR: 'e', MANIFEST_PARSED: 'm', LEVEL_SWITCHED: 'l' }
    static ErrorTypes = { NETWORK_ERROR: 'n', MEDIA_ERROR: 'd' }
    levels = []
    currentLevel = -1
    loadSource(): void {}
    attachMedia(): void {}
    on(): void {}
    destroy(): void {}
  }
  return { default: FakeHls }
})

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

function setup(resumeAt?: number, forceRemux = false) {
  const video = document.createElement('video')
  /* jsdom's track list is not an event target; the engine listens on it for embedded subtitles. */
  Object.defineProperty(video, 'textTracks', { value: Object.assign(new EventTarget(), { length: 0 }) })
  const ref = { current: video }
  return renderHook(
    ({ force, resume }: { force: boolean; resume?: number }) => usePlayerEngine(ref, 'http://panel/movie/u/p/1.mkv', force, resume),
    { initialProps: { force: forceRemux, resume: resumeAt } }
  )
}

beforeEach(() => {
  /* jsdom implements no media playback. */
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(async () => undefined)
  Object.assign(window, { elembi: { media } })
})

afterEach(() => {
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

  it('does not restart the title when the audio delay taps the element', async () => {
    const hook = setup(1830)
    await waitFor(() => expect(media.startHls).toHaveBeenCalledTimes(1))
    hook.rerender({ force: true, resume: 1830 })
    await act(async () => undefined)
    expect(media.probe).toHaveBeenCalledTimes(1)
    expect(media.startHls).toHaveBeenCalledTimes(1)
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
