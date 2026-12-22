// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CANCELLED_RETRIES, CANCELLED_RETRY_MS, MAX_RETRY_DELAY_MS, retryDelay, useAsync } from './useAsync'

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

  it('leaves the state as it was during a quiet retry, so its placeholder does not come back', async () => {
    const fn = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('refused')).mockReturnValue(new Promise(() => {}))
    const { result } = renderHook(() => useAsync(fn, [], { retryAfterMs: 1000, quietRetry: true }))
    expect(result.current.loading).toBe(true)
    await settle()
    await act(async () => vi.advanceTimersByTime(1000))
    expect(fn).toHaveBeenCalledTimes(2)
    expect(result.current).toEqual({ data: null, error: 'refused', loading: false })
  })

  it('never retries a call that did not ask for it, as the panel’s do not', async () => {
    const fn = vi.fn<() => Promise<string>>().mockRejectedValue(new Error('held'))
    const { result } = renderHook(() => useAsync(fn, []))
    await settle()
    await act(async () => vi.advanceTimersByTime(MAX_RETRY_DELAY_MS * 2))
    expect(result.current.error).toBe('held')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('never shows a cancelled request as an error, and asks again quietly', async () => {
    const fn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('fetch failed: Fetch request has been canceled'))
      .mockResolvedValue('ok')
    const { result } = renderHook(() => useAsync(fn, []))
    await settle()
    expect(result.current.error).toBeNull()
    expect(result.current.loading).toBe(true)

    await act(async () => vi.advanceTimersByTime(CANCELLED_RETRY_MS))
    await settle()
    expect(result.current).toEqual({ data: 'ok', error: null, loading: false })
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('stops asking after a few cancellations, still without an error', async () => {
    const fn = vi.fn<() => Promise<string>>().mockRejectedValue(new DOMException('The operation was aborted.', 'AbortError'))
    const { result } = renderHook(() => useAsync(fn, []))
    await settle()
    for (let i = 0; i < CANCELLED_RETRIES + 2; i++) {
      await act(async () => vi.advanceTimersByTime(MAX_RETRY_DELAY_MS))
      await settle()
    }
    expect(fn).toHaveBeenCalledTimes(CANCELLED_RETRIES + 1)
    expect(result.current.error).toBeNull()
    expect(result.current.loading).toBe(false)
  })
})
