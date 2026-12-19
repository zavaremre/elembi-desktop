import { useState } from 'react'
import { useAsync, type AsyncState } from './useAsync'
import type { MediaKind, TmdbDetail } from '@shared/types'

export interface DetailRef {
  kind: MediaKind
  id: number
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
