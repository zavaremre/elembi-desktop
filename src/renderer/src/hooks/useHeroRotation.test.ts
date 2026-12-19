// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HERO_ROTATE_MS, useHeroRotation } from './useHeroRotation'

/* The slide lives above the hook (App keeps it), as it does in the app. */
function useHarness({ count, running }: { count: number; running: boolean }): ReturnType<typeof useHeroRotation> {
  const [slide, setSlide] = useState(0)
  return useHeroRotation({ count, running, slide, onSlide: setSlide })
}

describe('useHeroRotation', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  const advance = (ms: number): void => {
    act(() => {
      vi.advanceTimersByTime(ms)
    })
  }

  it('turns one slide every 7.6 s and comes back to the first after the last', () => {
    const { result } = renderHook(useHarness, { initialProps: { count: 3, running: true } })
    expect(result.current.index).toBe(0)
    advance(HERO_ROTATE_MS)
    expect(result.current.index).toBe(1)
    advance(HERO_ROTATE_MS * 2)
    expect(result.current.index).toBe(0)
  })

  it('stands still while held: the player over Home or the window out of sight', () => {
    const { result, rerender } = renderHook(useHarness, { initialProps: { count: 5, running: true } })
    advance(HERO_ROTATE_MS)
    expect(result.current.index).toBe(1)

    rerender({ count: 5, running: false })
    advance(HERO_ROTATE_MS * 10)
    expect(result.current.index).toBe(1)
  })

  it('gives the slide on screen its full time once it runs again, so it does not jump at once', () => {
    const { result, rerender } = renderHook(useHarness, { initialProps: { count: 5, running: true } })
    /* Held 7 s into a slide: the old timer must not fire 0.6 s after the return. */
    advance(7000)
    rerender({ count: 5, running: false })
    advance(60_000)
    rerender({ count: 5, running: true })
    advance(HERO_ROTATE_MS - 1)
    expect(result.current.index).toBe(0)
    advance(1)
    expect(result.current.index).toBe(1)
  })

  it('starts the time over when the viewer steps with the arrows, both ways round', () => {
    const { result } = renderHook(useHarness, { initialProps: { count: 4, running: true } })
    advance(7000)
    act(() => result.current.step(-1))
    expect(result.current.index).toBe(3)
    advance(HERO_ROTATE_MS - 1)
    expect(result.current.index).toBe(3)
    advance(1)
    expect(result.current.index).toBe(0)
  })

  it('never turns a single slide, nor any slide when the system asks for reduced motion', () => {
    const single = renderHook(useHarness, { initialProps: { count: 1, running: true } })
    advance(HERO_ROTATE_MS * 3)
    expect(single.result.current.index).toBe(0)

    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }))
    const reduced = renderHook(useHarness, { initialProps: { count: 4, running: true } })
    advance(HERO_ROTATE_MS * 3)
    expect(reduced.result.current.index).toBe(0)
  })

  it('keeps the slide inside a list that became shorter', () => {
    const { result, rerender } = renderHook(useHarness, { initialProps: { count: 10, running: true } })
    advance(HERO_ROTATE_MS * 7)
    expect(result.current.index).toBe(7)
    rerender({ count: 3, running: true })
    expect(result.current.index).toBe(1)
    rerender({ count: 0, running: true })
    expect(result.current.index).toBe(0)
  })
})
