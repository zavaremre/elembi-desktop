import { useState } from 'react'
import { useAsync } from './useAsync'
import { useTitleGroups } from './useTitleGroups'
import { knownTmdb, matchTmdb } from '@/lib/providerTmdb'
import type { TmdbItem, VodItem } from '@shared/types'

export interface ProviderEpisode {
  id: number
  num: number
  title: string
  url: string
  still: string | null
}

export interface ProviderSeason {
  season: number
  episodes: ProviderEpisode[]
}

export interface ProviderSeriesView {
  /** Empty while they are read, and when the provider gives none. */
  seasons: ProviderSeason[]
  isLoading: boolean
  error: string | null
  /** Asks the provider for the episodes once more. One request a press: nothing here asks again by itself. */
  retry: () => void
  /** TMDB's entry for the series, which dresses the page. */
  tmdb: TmdbItem | null
  /** TMDB is still being asked which series this is. */
  isMatching: boolean
}

const NO_SEASONS: ProviderSeason[] = []

/**
 * Seasons and episodes come from the provider, because those are what can actually be played; TMDB is queried only to
 * dress the page. The two are read apart, so a panel that does not answer leaves the page its art and its cast.
 */
export function useProviderSeries(
  item: VodItem,
  /** Which of the series' copies has its episodes read; the art is the same for all of them. */
  copy: VodItem = item,
  /** The page's own TMDB entry, when it was opened from one: the name is not looked up again. */
  known: TmdbItem | null = null
): ProviderSeriesView {
  const groups = useTitleGroups()
  const [attempt, setAttempt] = useState(0)

  /* Not asked again when the number is learnt while the page is open: the page would blink. */
  const match = useAsync(async () => {
    /* An adult title is never sent to TMDB (mobile 851e2df). */
    if (known || item.adult) return known
    return (await knownTmdb('tv', groups.tmdbIdOf(item))) ?? matchTmdb(item.name, 'tv')
  }, [item.id, known?.id])

  const episodes = useAsync(async () => ({ of: copy.id, seasons: (await window.elembi.iptv.seriesInfo(copy.id)).seasons }), [copy.id, attempt])
  /* While another copy is read, the last one's episodes must not be played as its own. */
  const answer = !episodes.loading && episodes.data?.of === copy.id ? episodes.data : null

  return {
    seasons: answer?.seasons ?? NO_SEASONS,
    isLoading: !answer && !episodes.error,
    error: episodes.error,
    retry: () => setAttempt((count) => count + 1),
    tmdb: known ?? match.data,
    isMatching: !known && match.loading && !match.data
  }
}
