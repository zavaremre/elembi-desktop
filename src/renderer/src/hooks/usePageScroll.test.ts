// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RESTORE_LIMIT_MS, usePageScroll } from './usePageScroll'
import type { Visit } from './useViewStack'

/** A scroller that stops at its own foot, as a browser's does; jsdom has no layout of its own. */
function pageOf(height: number): { element: HTMLElement; grow: (height: number) => void } {
  const element = document.createElement('div')
  let foot = height
  let top = 0
  Object.defineProperty(element, 'scrollTop', { get: () => top, set: (value: number) => (top = Math.min(value, foot)) })
  return { element, grow: (next) => (foot = next) }
}

const show = (element: HTMLElement, first: Visit): { rerender: (visit: Visit) => void } =>
  renderHook((visit: Visit) => usePageScroll({ current: element }, visit), { initialProps: first })

beforeEach(() => vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] }))
afterEach(() => vi.useRealTimers())

describe('usePageScroll', () => {
  it('opens a page at its top and returns to the place it was left at', () => {
    const { element } = pageOf(3000)
    const { rerender } = show(element, { id: 0, scroll: 0 })
    element.scrollTop = 1200
    rerender({ id: 1, scroll: 0 })
    expect(element.scrollTop).toBe(0)
    rerender({ id: 2, scroll: 1200 })
    expect(element.scrollTop).toBe(1200)
  })

  it('waits for a page that is still filling in', () => {
    const { element, grow } = pageOf(400)
    show(element, { id: 1, scroll: 1200 })
    expect(element.scrollTop).toBe(400)
    grow(3000)
    act(() => vi.advanceTimersByTime(40))
    expect(element.scrollTop).toBe(1200)
  })

  it('leaves the page alone once the viewer moves it', () => {
    const { element, grow } = pageOf(400)
    show(element, { id: 1, scroll: 1200 })
    window.dispatchEvent(new Event('wheel'))
    element.scrollTop = 100
    grow(3000)
    act(() => vi.advanceTimersByTime(200))
    expect(element.scrollTop).toBe(100)
  })

  it('gives up on a page that stays short', () => {
    const { element, grow } = pageOf(400)
    show(element, { id: 1, scroll: 1200 })
    act(() => vi.advanceTimersByTime(RESTORE_LIMIT_MS + 100))
    grow(3000)
    act(() => vi.advanceTimersByTime(200))
    expect(element.scrollTop).toBe(400)
  })
})
