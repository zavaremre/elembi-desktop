import { useCallback, useMemo } from 'react'
import { genreNames, titleGenres, titleMeta, titleYear } from '@/lib/browseFilter'
import type { Genre, VodItem } from '@shared/types'
import { useCatalogueFacts } from './useCatalogueFacts'

/**
 * The line under a provider title wherever one is shown: its release year and its first genre, whichever is known,
 * and nothing when neither is. Never the provider's category, which files titles by package rather than by kind.
 * `genres` are TMDB's in the interface's language, null while they load.
 */
export function useTitleMeta(genres: readonly Genre[] | null): (item: VodItem) => string | null {
  const { facts } = useCatalogueFacts()
  const names = useMemo(() => ({ vod: genreNames(genres ?? [], 'vod'), series: genreNames(genres ?? [], 'series') }), [genres])
  return useCallback(
    (item) =>
      titleMeta(
        titleYear(item, facts, new Date().getFullYear()),
        titleGenres(item, facts, item.kind)
          .map((id) => names[item.kind].get(id))
          .find(Boolean)
      ),
    [facts, names]
  )
}
