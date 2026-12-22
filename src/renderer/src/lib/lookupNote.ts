import type { LookupProgress } from './browseFilter'
import type { CatalogueFacts } from './catalogueFacts'

/** What a page says of a lookup that is not over: how far it is, or that it has to wait for TMDB. */
export type LookupNote = { state: 'active'; percent: number } | { state: 'paused' }

/** Null when there is nothing to say: every title is answered for, or no lookup runs at all. */
export function lookupNote(state: CatalogueFacts['state'], { known, total }: LookupProgress): LookupNote | null {
  if (state === 'off' || state === 'loading' || known >= total) return null
  /* Rounded down, so that it never reads 100% with titles still to come. */
  return state === 'paused' ? { state } : { state, percent: Math.floor((known / total) * 100) }
}
