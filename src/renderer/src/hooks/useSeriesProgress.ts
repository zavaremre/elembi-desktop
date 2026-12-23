import { useAsync } from './useAsync'
import type { Progress } from '@shared/types'

/**
 * How far the viewer is in every episode, finished ones included. `progress` leaves out what was watched to the end
 * (it feeds "Continue watching"), so on its own a series' page would show no check on the episodes already seen and
 * would carry on from the one before them. Read again whenever a progress row changes, as useFinished does.
 */
export function useSeriesProgress(progress: readonly Progress[]): readonly Progress[] {
  const signature = progress.map((row) => `${row.key}@${row.updated}`).join('|')
  const finished = useAsync(() => window.elembi.store.finishedTitles(), [signature])
  return [...progress, ...(finished.data ?? [])]
}
