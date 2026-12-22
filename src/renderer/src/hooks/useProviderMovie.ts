import { useAsync, type AsyncState } from './useAsync'
import { useTitleGroups } from './useTitleGroups'
import { knownTmdb, matchFilm } from '@/lib/providerTmdb'
import type { TmdbItem, VodItem } from '@shared/types'

/** TMDB is asked again by itself after this long when it could not be reached (then twice as long each time). */
const TMDB_RETRY_MS = 30_000

/**
 * TMDB detail for a film in the provider catalogue: by its TMDB number when that is known, else matched by title, or
 * by another copy of the same film in the catalogue when TMDB does not know this copy's name.
 *
 * The page exists whether or not TMDB knows the film — the provider is what can
 * actually be played — so a miss leaves the page bare rather than unreachable. TMDB not answering is not a
 * miss: it comes back as an error and is asked again, so the page never says the title is unknown for it.
 */
export function useProviderMovie(item: VodItem | null, pool: VodItem[]): AsyncState<TmdbItem | null> {
  const hasPool = pool.length > 0
  const groups = useTitleGroups()
  return useAsync(
    async () => {
      /* An adult title is never sent to TMDB (mobile 851e2df): the page keeps the provider's cover and name. */
      if (!item || item.adult) return null
      return (await knownTmdb('movie', groups.tmdbIdOf(item))) ?? matchFilm(item, pool)
    },
    /* Not asked again when the number is learnt while the page is open: the page would blink. */
    [item?.id, hasPool],
    { retryAfterMs: TMDB_RETRY_MS }
  )
}
