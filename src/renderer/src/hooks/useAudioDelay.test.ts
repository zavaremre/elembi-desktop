// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAudioDelay } from './useAudioDelay'

const delayTime = { value: 0 }
const tapElement = vi.fn(() => ({ connect: vi.fn() }))

beforeEach(() => {
  delayTime.value = 0
  tapElement.mockClear()
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running'
      destination = {}
      createMediaElementSource = tapElement
      createDelay = () => ({ connect: vi.fn(), delayTime })
      close = async (): Promise<void> => undefined
    }
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function setup(enabled: boolean) {
  const ref = { current: document.createElement('video') }
  const onTap = vi.fn()
  return Object.assign(renderHook(() => useAudioDelay(ref, enabled, onTap)), { onTap })
}

describe('useAudioDelay', () => {
  it('is there before it has been used, and touches the sound only once it is', () => {
    const { result, onTap } = setup(true)
    expect(result.current.available).toBe(true)
    expect(tapElement).not.toHaveBeenCalled()

    act(() => result.current.nudge(50))
    act(() => result.current.nudge(50))
    expect(result.current.ms).toBe(100)
    expect(delayTime.value).toBeCloseTo(0.1)
    expect(tapElement).toHaveBeenCalledTimes(1)
    expect(onTap).toHaveBeenCalledTimes(1)

    act(() => result.current.reset())
    expect(result.current.ms).toBe(0)
    expect(delayTime.value).toBe(0)
  })

  it('is not there for a source that would fall silent', () => {
    const { result } = setup(false)
    expect(result.current.available).toBe(false)
    act(() => result.current.nudge(50))
    expect(tapElement).not.toHaveBeenCalled()
    expect(result.current.ms).toBe(0)
  })
})
