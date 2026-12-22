import { useEffect, useMemo, useState } from 'react'
import { useTitleGroups } from './useTitleGroups'
import { catalogueMatches, type CatalogueMatches } from '@/lib/tmdbAtProvider'
import type { ProviderIndex } from '@/lib/providerIndex'
import type { TitleHit } from '@shared/types'

/** Shorter queries match half of TMDB; the local name search already covers them. */
const MIN_QUERY = 3
/** Asked once typing pauses, not on every key. */
const PAUSE_MS = 350

const NONE: CatalogueMatches = { items: [], byHit: new Map() }

/**
 * Catalogue entries a search finds through TMDB, by every name it knows a
 * title by, for the search fields that look in the panel's catalogue. Shown
 * after the local name matches (`listed`, by title), which appear at once; without TMDB
 * (offline, no key) this stays empty and the local search stands alone.
 */
export function useTmdbAtProvider(query: string, index: ProviderIndex | null, listed: ReadonlySet<string>): CatalogueMatches {
  const groups = useTitleGroups()
  const [hits, setHits] = useState<{ query: string; hits: TitleHit[] } | null>(null)
  const text = query.trim()

  useEffect(() => {
    if (text.length < MIN_QUERY) return
    let current = true
    const timer = window.setTimeout(() => {
      window.elembi.tmdb
        .searchTitles(text)
        .then((found) => current && setHits({ query: text, hits: found }))
        .catch(() => current && setHits({ query: text, hits: [] }))
    }, PAUSE_MS)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [text])

  /* Only the answer to what is typed now; an older one would list titles the field no longer asks for. */
  const answer = hits?.query === text && text.length >= MIN_QUERY ? hits.hits : null
  return useMemo(() => (answer && index ? catalogueMatches(answer, index, groups, listed) : NONE), [answer, index, groups, listed])
}
