import type { ProviderIndex } from './providerIndex'
import type { TitleGroups } from './titleGroups'
import type { TitleHit, VodItem } from '@shared/types'

/** What TMDB's hits stand for in the panel's catalogue. */
export interface CatalogueMatches {
  /** The titles found, in TMDB's order, each once and none of those already listed. */
  items: VodItem[]
  /** The entry each hit stands for, by "movie:603" / "tv:1399", including ones already listed. */
  byHit: Map<string, VodItem>
}

export const hitKey = (kind: TitleHit['kind'], id: number): string => `${kind}:${id}`
export const entryKey = (item: VodItem): string => `${item.kind}-${item.id}`

/**
 * Finds TMDB's search hits in the catalogue by every name TMDB gave them, with
 * the same title index the home rows use: a film the panel lists as "Oda" is
 * found for "room". `listed` holds the titles the local name search already
 * shows (TitleGroups keyOf), so the same title never appears twice.
 */
export function catalogueMatches(
  hits: readonly TitleHit[],
  index: ProviderIndex,
  groups: TitleGroups,
  listed: ReadonlySet<string> = new Set()
): CatalogueMatches {
  const items: VodItem[] = []
  const byHit = new Map<string, VodItem>()
  const seen = new Set(listed)
  for (const hit of hits) {
    const entry = index.find(hit.titles, hit.year, hit.kind === 'tv' ? 'series' : 'vod')
    if (!entry) continue
    byHit.set(hitKey(hit.kind, hit.id), entry)
    const title = groups.keyOf(entry)
    if (seen.has(title)) continue
    seen.add(title)
    items.push(entry)
  }
  return { items, byHit }
}
