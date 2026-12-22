// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useScrolledPast } from './useScrolledPast'

let report: ((isIntersecting: boolean, top: number) => void) | null = null
class FakeObserver {
  constructor(callback: IntersectionObserverCallback) {
    report = (isIntersecting, top) =>
      callback([{ isIntersecting, boundingClientRect: { top } } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver)
  }
  observe(): void {}
  disconnect(): void {
    report = null
  }
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', FakeObserver)
  vi.stubGlobal('innerHeight', 800)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('is true only once the element is over the top of the page', () => {
  const element = { current: document.createElement('div') }
  const { result, unmount } = renderHook(() => useScrolledPast(element))
  /* The bento still fills the window, and the list's heading is under it. */
  act(() => report?.(false, 1200))
  expect(result.current).toBe(false)
  act(() => report?.(true, 300))
  expect(result.current).toBe(false)
  act(() => report?.(false, -40))
  expect(result.current).toBe(true)
  unmount()
  expect(report).toBeNull()
})
