import { useAsync } from './useAsync'
import type { Progress } from '@shared/types'

/**
 * Keys of the titles watched to the end ("vod:123"), from the local store (progress leaves them out). Read again
 * whenever a progress row changes, so a film finished in the player counts as soon as its page shows again; keyed by
 * the rows' keys and times rather than the array, so a caller handing a new array each render asks nothing more.
 * A title marked watched without ever being played changes no progress row: its page counts `revision` up instead.
 */
export function useFinished(progress: readonly Progress[], revision = 0): ReadonlySet<string> {
  const signature = progress.map((row) => `${row.key}@${row.updated}`).join('|')
  const finished = useAsync(() => window.elembi.store.finished(), [signature, revision])
  return new Set(finished.data ?? [])
}
