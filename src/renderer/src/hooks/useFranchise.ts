import { TITLE_LIST_RETRY, useAsync, type AsyncState } from './useAsync'
import { franchiseKey, type FranchiseSource } from '@/lib/franchise'
import type { MediaKind, TmdbItem } from '@shared/types'

/**
 * A universe's, studio's or channel's best known titles from TMDB (one or two pages, two more in another language
 * than Turkish, kept half a day by the main process); nothing asked when the title has no such source.
 */
export function useFranchise(kind: MediaKind, source: FranchiseSource | null): AsyncState<TmdbItem[]> {
  return useAsync(
    async () => (source ? window.elembi.tmdb.franchise(kind, source.query) : []),
    [kind, franchiseKey(source)],
    TITLE_LIST_RETRY
  )
}
