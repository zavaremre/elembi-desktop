// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Progress } from '@shared/types'
import { useSeriesProgress } from './useSeriesProgress'

const row = (id: number, position: number, updated = id): Progress => ({ key: `series:${id}`, kind: 'series', id, url: '', title: '', position, duration: 100, updated })

afterEach(() => vi.unstubAllGlobals())

describe('useSeriesProgress', () => {
  it('adds the episodes watched to the end, which progress leaves out, and reads them again only when a row changes', async () => {
    const finishedTitles = vi.fn(async () => [row(1, 100)])
    vi.stubGlobal('elembi', { store: { finishedTitles } })
    const { result, rerender } = renderHook(({ progress }) => useSeriesProgress(progress), { initialProps: { progress: [row(2, 40)] } })
    await act(async () => {})
    expect(result.current.map((entry) => entry.key)).toEqual(['series:2', 'series:1'])

    rerender({ progress: [row(2, 40)] })
    await act(async () => {})
    expect(finishedTitles).toHaveBeenCalledTimes(1)

    rerender({ progress: [row(2, 60, 9)] })
    await act(async () => {})
    expect(finishedTitles).toHaveBeenCalledTimes(2)
  })
})
