// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useChannelDay } from './useChannelDay'

const START = 1_800_000_000_000
const guide = vi.fn(async (id: number) => [{ title: `Program ${id}`, description: '', start: START, stop: START + 3_600_000 }])
const flush = (): Promise<void> => act(async () => void (await Promise.resolve()))

describe('useChannelDay', () => {
  beforeEach(() => {
    guide.mockClear()
    vi.stubGlobal('elembi', { iptv: { guide } })
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('never shows one channel the guide of another', async () => {
    const { result, rerender } = renderHook(({ id }) => useChannelDay(id, START), { initialProps: { id: 1 } })
    expect(result.current).toBeNull()
    await flush()
    expect(result.current?.[0]?.title).toBe('Program 1')
    rerender({ id: 2 })
    expect(result.current).toBeNull()
    await flush()
    expect(result.current?.[0]?.title).toBe('Program 2')
  })

  it('reads again as time passes, keeping what it shows meanwhile', async () => {
    const { result, rerender } = renderHook(({ now }) => useChannelDay(1, now), { initialProps: { now: START } })
    await flush()
    rerender({ now: START + 30_000 })
    expect(guide).toHaveBeenCalledTimes(1)
    rerender({ now: START + 3 * 60_000 })
    expect(guide).toHaveBeenCalledTimes(2)
    expect(result.current?.[0]?.title).toBe('Program 1')
    await flush()
  })

  it('takes a guide that cannot be read as no guide, and reads nothing without a channel', async () => {
    guide.mockRejectedValueOnce(new Error('no file'))
    const { result } = renderHook(() => useChannelDay(7, START))
    await flush()
    expect(result.current).toEqual([])
    guide.mockClear()
    renderHook(() => useChannelDay(null, START))
    expect(guide).not.toHaveBeenCalled()
  })
})
