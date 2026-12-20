import { useAsync } from './useAsync'
import type { Progress } from '@shared/types'

/**
 * Keys of the titles watched to the end ("vod:123"), from the local store (progress leaves them out). Read again
 * whenever progress changes, so a film finished in the player counts as soon as its page shows again.
 */
export function useFinished(progress: readonly Progress[]): ReadonlySet<string> {
  const finished = useAsync(() => window.elembi.store.finished(), [progress])
  return new Set(finished.data ?? [])
}
