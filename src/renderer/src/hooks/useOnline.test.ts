// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useBackOnline, useOnline } from './useOnline'
import type { LineHealth } from '@shared/types'

const setOnline = (value: boolean): void => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value)
  window.dispatchEvent(new Event(value ? 'online' : 'offline'))
}

afterEach(() => vi.restoreAllMocks())

describe('useOnline', () => {
  it('follows what the system says', () => {
    const { result } = renderHook(() => useOnline())
    act(() => setOnline(false))
    expect(result.current).toBe(false)
    act(() => setOnline(true))
    expect(result.current).toBe(true)
  })
})

describe('useBackOnline', () => {
  const ok: LineHealth = { state: 'ok' }

  it('loads once when the network comes back after the offline page, even when the page went first', () => {
    const back = vi.fn()
    const { rerender, result } = renderHook(({ active }) => useBackOnline(active, ok, back), { initialProps: { active: false } })
    act(() => setOnline(false))
    rerender({ active: true })
    expect(back).not.toHaveBeenCalled()
    /* What the app does: the system says online, React re-renders without the offline page, then this listener runs. */
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    rerender({ active: false })
    act(() => void window.dispatchEvent(new Event('online')))
    expect(back).toHaveBeenCalledOnce()
    expect(result.current).toBeTypeOf('number')
    act(() => setOnline(true))
    expect(back).toHaveBeenCalledOnce()
  })

  it('stays quiet when the offline page was left while still offline, or never shown', () => {
    const back = vi.fn()
    const { rerender } = renderHook(({ active }) => useBackOnline(active, ok, back), { initialProps: { active: false } })
    act(() => setOnline(false))
    rerender({ active: true })
    rerender({ active: false })
    act(() => setOnline(true))
    expect(back).not.toHaveBeenCalled()
    act(() => setOnline(false))
    act(() => setOnline(true))
    expect(back).not.toHaveBeenCalled()
  })

  it('reloads once in ten minutes however often the Wi-Fi flaps', () => {
    vi.useFakeTimers()
    vi.setSystemTime(1_800_000_000_000)
    const back = vi.fn()
    const { rerender } = renderHook(({ active }) => useBackOnline(active, ok, back), { initialProps: { active: false } })
    const flap = (): void => {
      act(() => setOnline(false))
      rerender({ active: true })
      act(() => setOnline(true))
      rerender({ active: false })
      act(() => void vi.advanceTimersByTime(3_000))
    }
    flap()
    flap()
    flap()
    expect(back).toHaveBeenCalledOnce()
    act(() => void vi.advanceTimersByTime(10 * 60_000))
    flap()
    expect(back).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('never reloads while the line is held or the details are suspect', () => {
    const back = vi.fn()
    const held: LineHealth = { state: 'unreachable', until: Date.now() + 60_000, hint: 'credentials' }
    const { rerender } = renderHook(({ active }) => useBackOnline(active, held, back), { initialProps: { active: false } })
    act(() => setOnline(false))
    rerender({ active: true })
    act(() => setOnline(true))
    expect(back).not.toHaveBeenCalled()
  })
})
