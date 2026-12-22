import { TITLE_LIST_RETRY, useAsync, type AsyncState } from './useAsync'
import type { TmdbItem } from '@shared/types'

/** A creator's series from TMDB (one request, kept by the main process); none asked without a creator. */
export function useCreatorSeries(personId: number | null): AsyncState<TmdbItem[]> {
  return useAsync(async () => (personId ? window.elembi.tmdb.creatorSeries(personId) : []), [personId], TITLE_LIST_RETRY)
}
