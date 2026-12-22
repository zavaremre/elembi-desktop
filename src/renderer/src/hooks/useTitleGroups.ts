import { createContext, useContext, useDeferredValue, useMemo } from 'react'
import { useCatalogueFacts } from './useCatalogueFacts'
import { EACH_ITS_OWN, buildTitleGroups, type TitleGroups } from '@/lib/titleGroups'
import type { VodItem } from '@shared/types'

/** Which of the provider's entries are one title, for every list that shows them. */
export const TitleGroupsContext = createContext<TitleGroups>(EACH_ITS_OWN)

export function useTitleGroups(): TitleGroups {
  return useContext(TitleGroupsContext)
}

/** The titles of the whole catalogue, adult entries included: those are only ever joined with one another. */
export function useCatalogueGroups(films: VodItem[] | null, series: VodItem[] | null): TitleGroups {
  const { facts } = useCatalogueFacts()
  /* Grouping tens of thousands of entries again must not hold up a click while titles are still looked up. */
  const known = useDeferredValue(facts)
  return useMemo(() => buildTitleGroups([...(films ?? []), ...(series ?? [])], known), [films, series, known])
}
