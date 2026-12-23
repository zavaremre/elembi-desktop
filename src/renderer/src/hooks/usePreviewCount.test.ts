// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PREVIEW_COUNTS_AFTER_MS, usePreviewCount } from './usePreviewCount'

describe('when a preview counts as watched', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('is after half a minute with a picture, once', () => {
    const onCount = vi.fn()
    renderHook(() => usePreviewCount(7, onCount))
    vi.advanceTimersByTime(PREVIEW_COUNTS_AFTER_MS - 1)
    expect(onCount).not.toHaveBeenCalled()
    vi.advanceTimersByTime(PREVIEW_COUNTS_AFTER_MS)
    expect(onCount.mock.calls).toEqual([[7]])
  })

  it('starts again with the next channel, and stops when the picture goes', () => {
    const onCount = vi.fn()
    const { rerender } = renderHook(({ id }: { id: number | null }) => usePreviewCount(id, onCount), {
      initialProps: { id: 7 as number | null }
    })
    vi.advanceTimersByTime(PREVIEW_COUNTS_AFTER_MS - 1)
    rerender({ id: 8 })
    vi.advanceTimersByTime(PREVIEW_COUNTS_AFTER_MS - 1)
    rerender({ id: null })
    vi.advanceTimersByTime(PREVIEW_COUNTS_AFTER_MS)
    expect(onCount).not.toHaveBeenCalled()
  })
})
