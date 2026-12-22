import { useSyncExternalStore } from 'react'
import { catalogueFactsStore, type CatalogueFacts } from '@/lib/catalogueFacts'

/** What TMDB is known to say about every title of the catalogue; grows while the main process looks titles up. */
export function useCatalogueFacts(): CatalogueFacts {
  return useSyncExternalStore(catalogueFactsStore.subscribe, catalogueFactsStore.get)
}
