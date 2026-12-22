import { useAsync } from './useAsync'
import type { WatchHistory } from '@shared/types'

/**
 * Everything watched, for the page behind the recent row's "See all": the row keeps only what is unfinished.
 * Read from this computer while the page is open, and again whenever the row's own rows change (a title removed,
 * marked as seen or played). Until the answer is here the row's rows stand in.
 */
export function useHistoryList(isOpen: boolean, row: WatchHistory): WatchHistory {
  const history = useAsync<WatchHistory | null>(
    async () => (isOpen ? window.elembi.store.history() : null),
    [isOpen, row.titles, row.channels]
  )
  return history.data ?? row
}
