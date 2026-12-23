// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useStreamCues } from './useStreamCues'
import { LOCAL_TRACK_ID } from './useSubtitles'

interface FakeCue {
  startTime: number
  endTime: number
  text: string
}

/* jsdom has no text tracks; this one is as a browser's: `activeCues` follow the element's own clock. */
class FakeTrack extends EventTarget {
  mode: TextTrackMode = 'disabled'
  constructor(
    readonly id: string,
    readonly kind: string,
    private readonly all: FakeCue[],
    private readonly video: HTMLVideoElement
  ) {
    super()
  }
  get cues(): FakeCue[] | null {
    return this.mode === 'disabled' ? null : this.all
  }
  get activeCues(): FakeCue[] | null {
    const now = this.video.currentTime
    return this.cues?.filter((cue) => cue.startTime <= now && now < cue.endTime) ?? null
  }
}

const LINES: FakeCue[] = [
  { startTime: 1, endTime: 6, text: 'one' },
  { startTime: 7, endTime: 14, text: 'two' }
]

function setup(delay: number) {
  const video = document.createElement('video')
  const tracks: FakeTrack[] = []
  const list = new EventTarget()
  Object.defineProperty(list, 'length', { get: () => tracks.length })
  Object.defineProperty(video, 'textTracks', { value: list })
  const sync = (): void => {
    for (let i = 0; i < 4; i++) Object.defineProperty(list, i, { value: tracks[i], configurable: true })
  }
  const ref = { current: video }
  const hook = renderHook((by: number) => useStreamCues(ref, by), { initialProps: delay })
  return Object.assign(hook, {
    add: (track: Partial<Pick<FakeTrack, 'id' | 'kind'>> = {}, lines = LINES): FakeTrack => {
      const added = new FakeTrack(track.id ?? '', track.kind ?? 'subtitles', lines, video)
      tracks.push(added)
      sync()
      act(() => void list.dispatchEvent(Object.assign(new Event('addtrack'), { track: added })))
      return added
    },
    remove: (track: FakeTrack): void => {
      tracks.splice(tracks.indexOf(track), 1)
      sync()
    },
    /** The clock moves, and the browser says so where its own lines change. */
    playTo: (seconds: number): void =>
      act(() => {
        video.currentTime = seconds
        for (const track of tracks) track.dispatchEvent(new Event('cuechange'))
        vi.advanceTimersByTime(100)
      })
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('TextTrack', FakeTrack)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('useStreamCues', () => {
  it('reads a track that comes after the player has started, and switches it on', () => {
    const player = setup(0)
    const track = player.add()
    expect(track.mode).toBe('hidden')
    player.playTo(2)
    expect(player.result.current.lines).toEqual(['one'])
    player.playTo(6.5)
    expect(player.result.current.lines).toEqual([])
  })

  it('shows the lines later for a delay above zero, sooner below it', () => {
    const later = setup(2)
    later.add()
    later.playTo(2)
    expect(later.result.current.lines).toEqual([])
    later.playTo(7.5)
    expect(later.result.current.lines).toEqual(['one'])

    const sooner = setup(-2)
    sooner.add()
    sooner.playTo(5.5)
    expect(sooner.result.current.lines).toEqual(['two'])
  })

  it('shows a changed delay at once, on a paused picture too', () => {
    const player = setup(0)
    player.add()
    player.playTo(6.5)
    player.rerender(1)
    expect(player.result.current.lines).toEqual(['one'])
    player.rerender(-1)
    expect(player.result.current.lines).toEqual(['two'])
    player.rerender(0)
    expect(player.result.current.lines).toEqual([])
  })

  it('leaves the loaded file and what is no subtitle alone', () => {
    const player = setup(0)
    const file = player.add({ id: LOCAL_TRACK_ID })
    player.add({ kind: 'metadata' })
    player.playTo(2)
    expect(file.mode).toBe('disabled')
    expect(player.result.current.lines).toEqual([])
  })

  it('lets go of a track the player has taken away', () => {
    const player = setup(1)
    const gone = player.add()
    player.playTo(3)
    expect(player.result.current.lines).toEqual(['one'])
    player.remove(gone)
    player.playTo(3.1)
    expect(player.result.current.lines).toEqual([])
  })

  it.each([0, 1])('keeps a track that was let go quiet while its session plays on (delay %i)', (delay) => {
    const player = setup(delay)
    player.add()
    player.playTo(3)
    expect(player.result.current.lines).toEqual(['one'])
    act(() => player.result.current.clear())
    player.playTo(3.5)
    player.playTo(9)
    expect(player.result.current.lines).toEqual([])

    player.add({}, [{ startTime: 1, endTime: 20, text: 'eins' }])
    player.playTo(9.5)
    expect(player.result.current.lines).toEqual(['eins'])
  })

  it('does not draw again while the lines stay the same', () => {
    const player = setup(1)
    player.add()
    player.playTo(3)
    const shown = player.result.current.lines
    player.playTo(3.5)
    expect(player.result.current.lines).toBe(shown)
  })
})
