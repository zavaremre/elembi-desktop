// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useHistoryList } from './useHistoryList'
import type { Progress, WatchHistory } from '@shared/types'

afterEach(() => vi.unstubAllGlobals())

const seen = (key: string): Progress => ({ key, kind: 'vod', id: 1, url: '', title: key, position: 99, duration: 100, updated: 0 })
const row = (): WatchHistory => ({ titles: [], channels: [] })

function start(history: () => Promise<WatchHistory>) {
  const read = vi.fn(history)
  vi.stubGlobal('elembi', { store: { history: read } })
  return read
}

describe('useHistoryList', () => {
  it('reads nothing while the page is closed', () => {
    const read = start(async () => row())
    const rows = row()
    const { result } = renderHook(() => useHistoryList(false, rows))
    expect(result.current).toBe(rows)
    expect(read).not.toHaveBeenCalled()
  })

  it('has the finished titles too once the page is open, and reads again when the row changes', async () => {
    const read = start(async () => ({ titles: [seen('vod:1')], channels: [] }))
    const { result, rerender } = renderHook(({ rows }) => useHistoryList(true, rows), { initialProps: { rows: row() } })
    await waitFor(() => expect(result.current.titles).toHaveLength(1))
    rerender({ rows: row() })
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
  })

  it('shows the row when the history cannot be read', async () => {
    const read = start(() => Promise.reject(new Error('no such call')))
    const rows = row()
    const { result } = renderHook(() => useHistoryList(true, rows))
    await waitFor(() => expect(read).toHaveBeenCalled())
    expect(result.current).toBe(rows)
  })
})
