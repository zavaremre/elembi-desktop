import { useState } from 'react'
import { useAsync } from './useAsync'
import type { SeasonDetail } from '@shared/types'

export interface TmdbSeasonView {
  detail: SeasonDetail | null
  isLoading: boolean
  error: string | null
  retry: () => void
}

/**
 * What TMDB says of one season: its episodes' names, lengths and plots. The answer is tagged with what it answers:
 * useAsync keeps the last one while the next is read, and the season before's names must not stand in this one's rows.
 */
export function useTmdbSeason(tvId: number | null, season: number | null): TmdbSeasonView {
  const [attempt, setAttempt] = useState(0)
  const answer = useAsync(
    async () => (tvId === null || season === null ? null : { tvId, season, detail: await window.elembi.tmdb.season(tvId, season) }),
    [tvId, season, attempt]
  )
  const own = answer.data && answer.data.tvId === tvId && answer.data.season === season ? answer.data : null
  return {
    detail: own?.detail ?? null,
    isLoading: tvId !== null && season !== null && !own && !answer.error,
    error: answer.error,
    retry: () => setAttempt((count) => count + 1)
  }
}
