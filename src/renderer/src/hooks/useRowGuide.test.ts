// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useRowGuide } from './useRowGuide'

const START = 1_800_000_000_000
const guide = vi.fn(async (id: number) => [{ title: `Program ${id}`, description: '', start: START, stop: START + 3_600_000 }])
const wait = (ms: number): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

describe('useRowGuide', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: START })
    guide.mockClear()
    vi.stubGlobal('elembi', { iptv: { guide } })
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('reads the rows the list stops at, not the ones that pass by', async () => {
    const { result, rerender } = renderHook(({ ids }) => useRowGuide(ids, START), { initialProps: { ids: [1, 2] } })
    await wait(50)
    rerender({ ids: [50, 51] })
    await wait(50)
    rerender({ ids: [90, 91] })
    await wait(200)
    expect(guide.mock.calls.map(([id]) => id)).toEqual([90, 91])
    expect(result.current.get(90)?.[0]?.title).toBe('Program 90')
    expect(result.current.has(1)).toBe(false)
  })

  it('reads a row once, and again when what was read is old', async () => {
    const { rerender } = renderHook(({ ids, now }) => useRowGuide(ids, now), { initialProps: { ids: [1, 2], now: START } })
    await wait(200)
    rerender({ ids: [2, 3], now: START })
    await wait(200)
    expect(guide.mock.calls.map(([id]) => id)).toEqual([1, 2, 3])
    await wait(16 * 60_000)
    rerender({ ids: [2, 3], now: Date.now() })
    await wait(200)
    expect(guide.mock.calls.map(([id]) => id)).toEqual([1, 2, 3, 2, 3])
  })

  it('takes a guide that cannot be read as no guide', async () => {
    guide.mockRejectedValueOnce(new Error('no file'))
    const { result } = renderHook(() => useRowGuide([7], START))
    await wait(200)
    expect(result.current.get(7)).toEqual([])
  })
})
