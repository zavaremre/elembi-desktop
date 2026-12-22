import { TITLE_LIST_RETRY, useAsync, type AsyncState } from './useAsync'
import type { TmdbItem } from '@shared/types'

/** A director's films from TMDB (one request, kept by the main process); none asked without a director. */
export function useDirectorFilms(personId: number | null): AsyncState<TmdbItem[]> {
  return useAsync(async () => (personId ? window.elembi.tmdb.directorFilms(personId) : []), [personId], TITLE_LIST_RETRY)
}
