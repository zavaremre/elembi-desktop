import type { TmdbItem, VodItem } from '@shared/types'

/**
 * A title page's related rows, in this order, each holding only titles the provider has (decision 2026-12-10:
 * "izleyemedikten sonra bulsa ne olacak") and each title in the first row it fits, never twice:
 *
 *   1. collection  the film series ("Örümcek Adam Serisi"), next film first ("Sıradaki")   films
 *   2. person      the director's other films / the creator's other series                  films / series
 *   3. franchise   the universe, studio or channel ("Marvel Sinematik Evreni", "HBO dizileri")
 *   4. similar     TMDB's recommended and similar titles ranked again, filled from the catalogue by genre and then
 *                  from the provider category the title is filed in. The category had a row of its own until
 *                  2026-12-23; the owner does not want the provider's categories named on a title's page.
 *
 * An empty row is left out, and the franchise row needs ROW_MIN titles: two posters under a studio's name say
 * nothing. A row left out gives its titles back to the rows after it. Pure, so the phones
 * (packages/core) and Android TV (Kotlin) can port it line for line.
 */

/** A row's titles at most. */
export const ROW_MAX = 20
/** The franchise row is left out with fewer titles than this. */
export const ROW_MIN = 3
/**
 * The similar row is filled from the catalogue up to this many when TMDB's lists give fewer: four of them can stand
 * beside the cast (lib/titlePicks.ts), and the rest still fill the widest page's nine places.
 */
export const SIMILAR_TARGET = 16

export type RelatedRowKind = 'collection' | 'person' | 'franchise' | 'similar'

/** A card: a TMDB title (opens its TMDB page) or a provider entry (opens the provider's page). */
export type RelatedCard =
  | { source: 'tmdb'; item: TmdbItem; next: boolean }
  | { source: 'provider'; item: VodItem }

export interface RelatedRow {
  kind: RelatedRowKind
  cards: RelatedCard[]
}

export interface RelatedInput {
  /** The page's title: never in a row. */
  current: Pick<TmdbItem, 'id' | 'kind'>
  /** The page's title at the provider (keyOf): never in a row either. */
  ownKey: string | null
  /** The series row's films (collectionRow), and the one marked "Sıradaki". */
  collection: { items: readonly TmdbItem[]; nextId: number | null }
  /** The director's films or the creator's series, as TMDB lists them. */
  person: readonly TmdbItem[]
  /** The universe's, studio's or channel's titles, as TMDB lists them. */
  franchise: readonly TmdbItem[]
  /** TMDB's lists ranked (rankSimilar). */
  similar: readonly TmdbItem[]
  /** The provider's titles to fill the similar row with: by genre (catalogueFill), then its category's (categoryTitles). */
  fill: readonly VodItem[]
  /** Whether the provider has a TMDB title. */
  isPlayable: (item: TmdbItem) => boolean
  /** Which title a provider entry is, whichever copy (TitleGroups keyOf). */
  keyOf: (item: VodItem) => string
  /** keyOf the provider entry a TMDB title matches, or null: joins a TMDB title to its provider card. */
  providerKeyOf: (item: TmdbItem) => string | null
}

interface Spec {
  kind: RelatedRowKind
  tmdb: readonly TmdbItem[]
  /** The provider's own titles, which only top the row up to `fillTo`. */
  provider: readonly VodItem[]
  min: number
  fillTo?: number
  nextId?: number | null
}

/** Builds the rows in their order; see the file's comment for the rules. */
export function buildRelatedRows(input: RelatedInput): RelatedRow[] {
  const seen = new Set<string>([`tmdb:${input.current.kind}:${input.current.id}`, ...(input.ownKey ? [input.ownKey] : [])])
  const specs: Spec[] = [
    { kind: 'collection', tmdb: input.collection.items, provider: [], min: 1, nextId: input.collection.nextId },
    { kind: 'person', tmdb: input.person, provider: [], min: 1 },
    { kind: 'franchise', tmdb: input.franchise, provider: [], min: ROW_MIN },
    { kind: 'similar', tmdb: input.similar, provider: input.fill, min: 1, fillTo: SIMILAR_TARGET }
  ]
  const rows: RelatedRow[] = []
  for (const spec of specs) {
    const taken = new Set<string>()
    const cards: RelatedCard[] = []
    const free = (keys: readonly string[]): boolean => keys.every((key) => !seen.has(key) && !taken.has(key))
    for (const item of spec.tmdb) {
      if (cards.length === ROW_MAX) break
      if (item.kind !== input.current.kind || !input.isPlayable(item)) continue
      const provider = input.providerKeyOf(item)
      const keys = [`tmdb:${item.kind}:${item.id}`, ...(provider ? [provider] : [])]
      if (!free(keys)) continue
      keys.forEach((key) => taken.add(key))
      cards.push({ source: 'tmdb', item, next: item.id === spec.nextId })
    }
    const limit = Math.min(ROW_MAX, spec.fillTo ?? ROW_MAX)
    for (const item of spec.provider) {
      if (cards.length >= limit) break
      const key = input.keyOf(item)
      if (!free([key])) continue
      taken.add(key)
      cards.push({ source: 'provider', item })
    }
    if (cards.length < spec.min) continue
    taken.forEach((key) => seen.add(key))
    rows.push({ kind: spec.kind, cards })
  }
  return rows
}
