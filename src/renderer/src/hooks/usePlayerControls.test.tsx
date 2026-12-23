// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePlayerControls } from './usePlayerControls'

const play = vi.fn(() => Promise.resolve())
const pause = vi.fn()

function Harness(): React.JSX.Element {
  const videoRef = useRef<HTMLVideoElement>(null)
  usePlayerControls(videoRef, { isLive: false, enabled: true, timeline: null, menuOpen: false, onExit: vi.fn() })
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
})
