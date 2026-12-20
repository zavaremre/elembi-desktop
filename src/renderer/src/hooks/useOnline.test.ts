// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useBackOnline, useOnline } from './useOnline'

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
  it('loads once when the network comes back after the offline page, even when the page went first', () => {
    const back = vi.fn()
    const { rerender } = renderHook(({ active }) => useBackOnline(active, back), { initialProps: { active: false } })
    act(() => setOnline(false))
    rerender({ active: true })
    expect(back).not.toHaveBeenCalled()
    /* What the app does: the system says online, React re-renders without the offline page, then this listener runs. */
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    rerender({ active: false })
    act(() => void window.dispatchEvent(new Event('online')))
    expect(back).toHaveBeenCalledOnce()
    act(() => setOnline(true))
    expect(back).toHaveBeenCalledOnce()
  })

  it('stays quiet when the offline page was left while still offline, or never shown', () => {
    const back = vi.fn()
    const { rerender } = renderHook(({ active }) => useBackOnline(active, back), { initialProps: { active: false } })
    act(() => setOnline(false))
    rerender({ active: true })
    rerender({ active: false })
    act(() => setOnline(true))
    expect(back).not.toHaveBeenCalled()
    act(() => setOnline(false))
    act(() => setOnline(true))
    expect(back).not.toHaveBeenCalled()
  })
})
