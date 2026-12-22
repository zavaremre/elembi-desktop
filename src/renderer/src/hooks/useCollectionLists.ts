import { useAsync, type AsyncState } from './useAsync'
import type { BentoCollection } from '@/lib/bentoLists'
import type { HomeList } from '@/lib/homeLists'
import type { TmdbItem } from '@shared/types'

/** A showcase collection; the bento's and the home rows' lists are built from what the app already holds (lib/bentoLists, lib/homeLists). */
export type CollectionId = 'top-rated' | 'now-playing' | 'airing-today' | 'provider-vod' | BentoCollection | HomeList

/** The collections fetched from TMDB when opened. */
type FetchedCollection = 'top-rated' | 'now-playing' | 'airing-today'

const LOADERS: Record<FetchedCollection, () => Promise<TmdbItem[]>> = {
  'top-rated': () => window.elembi.tmdb.topRated('movie'),
  'now-playing': () => window.elembi.tmdb.nowPlaying(),
  'airing-today': () => window.elembi.tmdb.airingToday()
}

const isFetched = (id: CollectionId): id is FetchedCollection => id in LOADERS

/** Fetches the list behind a showcase collection when it is opened; the others ask nothing. */
export function useCollectionList(id: CollectionId | null): AsyncState<TmdbItem[]> {
  return useAsync(async () => {
    if (!id || !isFetched(id)) return []
    return LOADERS[id]()
  }, [id])
}
