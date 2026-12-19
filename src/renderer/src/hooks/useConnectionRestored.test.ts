// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useConnectionRestored } from './useConnectionRestored'

describe('useConnectionRestored', () => {
  it('announces once per change from failed to working, and not on reloads or new callbacks', () => {
    const onRestored = vi.fn()
    const { rerender } = renderHook(({ bad, good }) => useConnectionRestored({ bad, good }, () => onRestored()), {
      initialProps: { bad: false, good: false }
    })
    rerender({ bad: false, good: true })
    expect(onRestored).not.toHaveBeenCalled()
    /* A list reload and a fresh callback on every render. */
    rerender({ bad: false, good: false })
    rerender({ bad: false, good: true })
    rerender({ bad: false, good: true })
    expect(onRestored).not.toHaveBeenCalled()

    rerender({ bad: true, good: false })
    rerender({ bad: false, good: false })
    rerender({ bad: false, good: true })
    rerender({ bad: false, good: true })
    expect(onRestored).toHaveBeenCalledTimes(1)
  })
})
