// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSettled } from './useSettled'

describe('useSettled', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('acts once, on the last of several quick choices', () => {
    const run = vi.fn()
    const { result } = renderHook(() => useSettled(500))
    for (const choice of [1, 2, 3, 4, 5]) {
      act(() => result.current.settle(() => run(choice)))
      vi.advanceTimersByTime(300)
    }
    expect(run).not.toHaveBeenCalled()
    vi.advanceTimersByTime(200)
    expect(run.mock.calls).toEqual([[5]])
  })

  it('does nothing once called off', () => {
    const run = vi.fn()
    const { result } = renderHook(() => useSettled(500))
    act(() => result.current.settle(run))
    result.current.cancel()
    vi.advanceTimersByTime(1000)
    expect(run).not.toHaveBeenCalled()
  })

  it('does nothing after the page is gone', () => {
    const run = vi.fn()
    const { result, unmount } = renderHook(() => useSettled(500))
    act(() => result.current.settle(run))
    unmount()
    vi.advanceTimersByTime(1000)
    expect(run).not.toHaveBeenCalled()
  })
})
