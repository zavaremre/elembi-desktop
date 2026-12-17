// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_RETRY_DELAY_MS, retryDelay, useAsync } from './useAsync'

describe('retryDelay', () => {
  it('doubles the wait after each failed retry and stops growing at the cap', () => {
    expect(retryDelay(30_000, 0)).toBe(30_000)
    expect(retryDelay(30_000, 1)).toBe(60_000)
    expect(retryDelay(30_000, 3)).toBe(240_000)
    expect(retryDelay(30_000, 10)).toBe(MAX_RETRY_DELAY_MS)
  })
})

describe('useAsync', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  /* Lets the call's promise settle and React apply the state it set. */
  const settle = (): Promise<void> => act(async () => {})

  it('tries a failed call again by itself when asked to, and stops once it answers', async () => {
    const fn = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('down')).mockResolvedValue('ok')
    const { result } = renderHook(() => useAsync(fn, [], { retryAfterMs: 1000 }))
    await settle()
    expect(result.current.error).toBe('down')
    expect(fn).toHaveBeenCalledTimes(1)

    await act(async () => vi.advanceTimersByTime(1000))
    await settle()
    expect(result.current).toEqual({ data: 'ok', error: null, loading: false })
    expect(fn).toHaveBeenCalledTimes(2)

    await act(async () => vi.advanceTimersByTime(MAX_RETRY_DELAY_MS))
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('never retries a call that did not ask for it, as the panel’s do not', async () => {
    const fn = vi.fn<() => Promise<string>>().mockRejectedValue(new Error('held'))
    const { result } = renderHook(() => useAsync(fn, []))
    await settle()
    await act(async () => vi.advanceTimersByTime(MAX_RETRY_DELAY_MS * 2))
    expect(result.current.error).toBe('held')
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
