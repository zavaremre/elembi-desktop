import { useAsync, type AsyncState } from './useAsync'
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
  seasons: ProviderSeason[]
  episodeCount: number
  /** Best TMDB series match, used for artwork and the overview only. */
  tmdb: TmdbItem | null
}

/**
 * Seasons and episodes come from the provider, because those are what can
 * actually be played; TMDB is queried only to dress the page.
 */
export function useProviderSeries(item: VodItem | null): AsyncState<ProviderSeriesView | null> {
  const groups = useTitleGroups()
  return useAsync(async () => {
    if (!item) return null
    /* An adult title is never sent to TMDB (mobile 851e2df). */
    const dress = async (): Promise<TmdbItem | null> =>
      item.adult ? null : ((await knownTmdb('tv', groups.tmdbIdOf(item))) ?? matchTmdb(item.name, 'tv'))
    const [info, tmdb] = await Promise.all([
      window.elembi.iptv.seriesInfo(item.id),
      dress()
    ])

    return {
      seasons: info.seasons,
      episodeCount: info.seasons.reduce((total, season) => total + season.episodes.length, 0),
      tmdb
    }
    /* Not on the TMDB number too: learnt while the page is open, it would ask the panel for the episodes again. */
  }, [item?.id])
}
