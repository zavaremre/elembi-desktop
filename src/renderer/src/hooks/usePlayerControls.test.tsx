// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePlayerControls } from './usePlayerControls'
import type { Timeline } from './usePlayerEngine'

const play = vi.fn(() => Promise.resolve())
const pause = vi.fn()

function Harness({ timeline = null }: { timeline?: Timeline | null }): React.JSX.Element {
  const videoRef = useRef<HTMLVideoElement>(null)
  usePlayerControls(videoRef, { isLive: false, enabled: true, timeline, menuOpen: false, onExit: vi.fn() })
  return (
    <>
      <video ref={videoRef} />
      <input type="range" aria-label="volume" min={0} max={1} step={0.02} defaultValue={0.5} />
      <input type="text" aria-label="search" />
    </>
  )
}

beforeEach(() => {
  Object.assign(window, { elembi: { win: { isFullscreen: () => Promise.resolve(false) } } })
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  play.mockClear()
  pause.mockClear()
})

const toggles = (): number => play.mock.calls.length + pause.mock.calls.length

describe('usePlayerControls shortcuts', () => {
  it('still pauses with Space after a slider was moved', () => {
    render(<Harness />)
    fireEvent.keyDown(screen.getByLabelText('volume'), { key: ' ' })
    expect(toggles()).toBe(1)
  })

  it('leaves the arrows to the slider that has the focus', () => {
    const { container } = render(<Harness />)
    const video = container.querySelector('video')
    if (!video) throw new Error('no video')
    video.volume = 0.5
    fireEvent.keyDown(screen.getByLabelText('volume'), { key: 'ArrowUp' })
    expect(video.volume).toBe(0.5)
    fireEvent.keyDown(document.body, { key: 'ArrowUp' })
    expect(video.volume).toBeCloseTo(0.55)
  })

  it('leaves every key to a text field', () => {
    render(<Harness />)
    fireEvent.keyDown(screen.getByLabelText('search'), { key: ' ' })
    expect(toggles()).toBe(0)
  })

  it('counts every arrow press while a remuxed title is still going to the last place', () => {
    let place = 1000
    const seek = vi.fn((seconds: number) => {
      place = seconds
    })
    render(<Harness timeline={{ offset: 900, duration: 7200, position: () => place, seek }} />)
    for (let press = 0; press < 3; press++) fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    const step = seek.mock.calls[0][0] - 1000
    expect(step).toBeGreaterThan(0)
    expect(seek.mock.calls.map(([seconds]) => seconds)).toEqual([1000 + step, 1000 + 2 * step, 1000 + 3 * step])
  })
})
