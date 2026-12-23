// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastContext, type ShowToast } from '@/components/toast/ToastContext'
import { makeT } from '@/i18n'
import { changedSearches } from '@shared/searchHistory'
import type { SearchHistoryChange, SearchHistoryEntry } from '@shared/types'
import { useRecentSearches } from './useRecentSearches'

/** The main process's side: what it keeps, and hands back. */
let kept: SearchHistoryEntry[] = []
const toast = vi.fn<ShowToast>()
const wrapper = ({ children }: { children: ReactNode }): React.JSX.Element => <ToastContext.Provider value={toast}>{children}</ToastContext.Provider>

async function start() {
  const hook = renderHook(({ revision }) => useRecentSearches(revision, makeT('en')), { wrapper, initialProps: { revision: 0 } })
  await act(async () => undefined)
  return hook
}

describe('useRecentSearches', () => {
  beforeEach(() => {
    kept = [
      { query: 'oda', at: 2 },
      { query: 'göl', at: 1 }
    ]
    toast.mockClear()
    vi.stubGlobal('elembi', {
      store: {
        searches: async () => kept,
        changeSearches: async (change: SearchHistoryChange) => (kept = changedSearches(kept, change))
      }
    })
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('puts a new search on top and keeps it', async () => {
    const { result } = await start()
    await act(async () => result.current.remember(' deniz '))
    expect(result.current.queries).toEqual(['deniz', 'oda', 'göl'])
    expect(kept.map((entry) => entry.query)).toEqual(['deniz', 'oda', 'göl'])
  })

  it('takes one out', async () => {
    const { result } = await start()
    await act(async () => result.current.remove('oda'))
    expect(result.current.queries).toEqual(['göl'])
  })

  it('clears them all, and "Undo" puts them back in their order', async () => {
    const { result } = await start()
    await act(async () => result.current.clear())
    expect(result.current.queries).toEqual([])
    expect(kept).toEqual([])
    await act(async () => toast.mock.calls[0][1]?.action?.onClick())
    expect(result.current.queries).toEqual(['oda', 'göl'])
  })

  it('reads them again for another subscription', async () => {
    const { result, rerender } = await start()
    kept = []
    rerender({ revision: 1 })
    await act(async () => undefined)
    expect(result.current.queries).toEqual([])
  })
})
