import { useState } from 'react'
import { useAsync, type AsyncState } from './useAsync'
import type { MediaKind, TmdbDetail, VodItem } from '@shared/types'

export interface DetailRef {
  kind: MediaKind
  id: number
  /**
   * The provider entry the page was opened from (a provider film handed over once TMDB knew it): Play plays this
   * copy, not whichever copy the title lookup finds first.
   */
  entry?: VodItem
}

export interface TmdbDetailState extends AsyncState<TmdbDetail | null> {
  retry: () => void
}

/** Loads the full TMDB record behind the detail page; retry asks again for the same title. */
export function useTmdbDetail(ref: DetailRef | null): TmdbDetailState {
  const [attempt, setAttempt] = useState(0)
  const state = useAsync(async () => {
    if (!ref) return null
    return window.elembi.tmdb.full(ref.kind, ref.id)
  }, [ref?.kind, ref?.id, attempt])
  return { ...state, retry: () => setAttempt((n) => n + 1) }
}
