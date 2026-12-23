import { useCallback, useEffect, useState } from 'react'
import { useToast } from '@/components/toast/ToastContext'
import type { Translate } from '@/i18n'
import { changedSearches } from '@shared/searchHistory'
import type { SearchHistoryChange, SearchHistoryEntry } from '@shared/types'

export interface RecentSearches {
  /** What was searched for lately, newest first. */
  queries: string[]
  /** Called when a result is opened or the search is sent, not for every letter typed. */
  remember: (query: string) => void
  remove: (query: string) => void
  /** Clears all of them at once; the toast can put them back, so nothing is asked first. */
  clear: () => void
}

/**
 * The searches offered while a search field is empty (the phones' useRecentSearches), kept in the main process.
 *
 * [revision] changes when another subscription was saved; its searches are its own.
 */
export function useRecentSearches(revision: number, t: Translate): RecentSearches {
  const [rows, setRows] = useState<SearchHistoryEntry[]>([])
  const toast = useToast()

  useEffect(() => {
    let isAlive = true
    window.elembi.store
      .searches()
      .then((kept) => isAlive && setRows(kept))
      .catch((error: unknown) => console.warn('[search] recent searches not read:', error))
    return () => {
      isAlive = false
    }
  }, [revision])

  /* The list answers the click at once; the kept one replaces the guess when it lands, as for favourites. */
  const change = useCallback((next: SearchHistoryChange): void => {
    setRows((current) => changedSearches(current, next))
    window.elembi.store
      .changeSearches(next)
      .then(setRows)
      .catch((error: unknown) => console.warn('[search] recent searches not kept:', error))
  }, [])

  return {
    queries: rows.map((row) => row.query),
    remember: (query) => {
      if (query.trim()) change({ remove: [], add: [{ query, at: Date.now() }] })
    },
    remove: (query) => change({ remove: [query], add: [] }),
    clear: () => {
      if (rows.length === 0) return
      change({ remove: rows.map((row) => row.query), add: [] })
      toast(t('search.historyCleared'), { action: { label: t('common.undo'), onClick: () => change({ remove: [], add: rows }) } })
    }
  }
}
