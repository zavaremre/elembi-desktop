// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useDocumentVisible } from './useDocumentVisible'

let state: DocumentVisibilityState = 'visible'
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })

const become = (next: DocumentVisibilityState): void => {
  act(() => {
    state = next
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

describe('useDocumentVisible', () => {
  afterEach(() => {
    state = 'visible'
  })

  it('follows the window being minimised or hidden and shown again', () => {
    const { result } = renderHook(() => useDocumentVisible())
    expect(result.current).toBe(true)
    become('hidden')
    expect(result.current).toBe(false)
    become('visible')
    expect(result.current).toBe(true)
  })

  it('reads a window that starts hidden as hidden', () => {
    state = 'hidden'
    const { result } = renderHook(() => useDocumentVisible())
    expect(result.current).toBe(false)
  })

  it('stops listening once nothing uses it', () => {
    const remove = vi.spyOn(document, 'removeEventListener')
    const { unmount } = renderHook(() => useDocumentVisible())
    unmount()
    expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
    remove.mockRestore()
  })
})
