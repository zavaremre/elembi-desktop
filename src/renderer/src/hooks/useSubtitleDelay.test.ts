// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSubtitleDelay } from './useSubtitleDelay'

const sync = vi.fn(async (_key: string) => ({ delay: 0 }))
const saveSync = vi.fn(async () => true)

beforeEach(() => {
  vi.useFakeTimers()
  sync.mockReset().mockResolvedValue({ delay: 0 })
  saveSync.mockClear()
  vi.stubGlobal('elembi', { subs: { sync, saveSync } })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const settle = (): Promise<void> => act(async () => undefined)

describe('useSubtitleDelay', () => {
  it('starts with the delay kept for the title, and says that it is kept', async () => {
    sync.mockResolvedValue({ delay: 1.5 })
    const { result } = renderHook(() => useSubtitleDelay('vod:1'))
    expect(result.current.seconds).toBe(0)
    await settle()
    expect(result.current).toMatchObject({ seconds: 1.5, isRemembered: true })
  })

  it('writes a run of steps once', async () => {
    const { result } = renderHook(() => useSubtitleDelay('vod:1'))
    await settle()
    act(() => result.current.nudge(0.25))
    act(() => result.current.nudge(0.25))
    act(() => result.current.nudge(-1))
    expect(result.current).toMatchObject({ seconds: -0.5, isRemembered: false })
    expect(saveSync).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(500))
    expect(saveSync.mock.calls).toEqual([['vod:1', { delay: -0.5 }]])
  })

  it('writes a step made just before the player closes', async () => {
    const { result, unmount } = renderHook(() => useSubtitleDelay('vod:1'))
    await settle()
    act(() => result.current.nudge(1))
    unmount()
    expect(saveSync.mock.calls).toEqual([['vod:1', { delay: 1 }]])
    vi.advanceTimersByTime(1000)
    expect(saveSync).toHaveBeenCalledTimes(1)
  })

  it('does not carry the delay of one title into the next', async () => {
    const { result, rerender } = renderHook(({ key }) => useSubtitleDelay(key), { initialProps: { key: 'vod:1' } })
    await settle()
    act(() => result.current.nudge(1))
    rerender({ key: 'vod:2' })
    expect(result.current.seconds).toBe(0)
    expect(saveSync.mock.calls).toEqual([['vod:1', { delay: 1 }]])
    await settle()
    expect(result.current).toMatchObject({ seconds: 0, isRemembered: false })
  })

  it('keeps a step made before the store has answered', async () => {
    let answer = (_: { delay: number }): void => undefined
    sync.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { result } = renderHook(() => useSubtitleDelay('vod:1'))
    act(() => result.current.nudge(0.25))
    await act(async () => answer({ delay: 4 }))
    expect(result.current.seconds).toBe(0.25)
  })

  it('goes no further than its limit, either way', async () => {
    const { result } = renderHook(() => useSubtitleDelay('vod:1', 2))
    await settle()
    act(() => result.current.nudge(5))
    expect(result.current).toMatchObject({ seconds: 2, canMore: false, canLess: true })
    act(() => result.current.nudge(-9))
    expect(result.current).toMatchObject({ seconds: -2, canMore: true, canLess: false })
  })

  it('goes back to none', async () => {
    sync.mockResolvedValue({ delay: 3 })
    const { result } = renderHook(() => useSubtitleDelay('vod:1'))
    await settle()
    act(() => result.current.reset())
    act(() => vi.advanceTimersByTime(500))
    expect(result.current).toMatchObject({ seconds: 0, isRemembered: false })
    expect(saveSync.mock.calls).toEqual([['vod:1', { delay: 0 }]])
  })
})
