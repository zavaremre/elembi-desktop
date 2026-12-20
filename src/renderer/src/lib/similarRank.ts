import { movieGenreIds, sameForm } from '@shared/genres'
import type { MediaKind, TitleFacts, TmdbItem, VodItem } from '@shared/types'
import { titleKey } from './genreRails'

/**
 * A title page's "Benzer filmler" / "Benzer diziler": TMDB's recommended and similar titles joined and ranked
 * again, then, when the provider has too few of them, the provider's best rated titles of the same genres. Pure,
 * so the phones (packages/core) and Android TV (Kotlin) can port it line for line.
 *
 * What TMDB gives: `recommendations` comes from what viewers of the title also rated, and is usually the better
 * list; `similar` is TMDB's own match on keywords and genres, so a title found there shares keywords with the page
 * (a title's keywords are not in either list, and reading them would cost a request per title). Both arrive with
 * the page's detail, nothing more is asked.
 */

/** Weights of the score below, highest first: where TMDB put the title outweighs everything else. */
export const SIMILAR_WEIGHTS = {
  /** In TMDB's recommendations: up to this much, less the further down its list. */
  recommendation: 3,
  /** In TMDB's similar list (keyword and genre neighbours): up to this much, the same way. */
  similar: 1.5,
  /** The share of the page's genres the title has, times this. */
  genres: 2,
  /** Released within ERA_NEAR years of the page's title: this much; within ERA_FAR: half. */
  era: 1,
  /** TMDB's score above 5 of 10, scaled to 0..1, times this. */
  rating: 1
} as const

const ERA_NEAR = 5
const ERA_FAR = 10

/** What the score is measured against: the page's title. */
export interface SimilarTarget {
  kind: MediaKind
  /** TMDB genre ids in the title's own kind (TmdbDetail.genreIds). */
  genreIds: readonly number[]
  year: string | null
}

/** Where a candidate stands in TMDB's two lists: its index in each, or -1 when it is not in it. */
interface Placement {
  recommendation: number
  similar: number
}

/** A place in a list as a share of its weight: the first counts in full, the last a little over half. */
function listShare(index: number, length: number): number {
  return index < 0 || length === 0 ? 0 : 1 - index / (2 * length)
}

/** The candidate's score against the page's title: TMDB's lists first, then shared genres, era and score (SIMILAR_WEIGHTS). */
export function similarityScore(
  candidate: Pick<TmdbItem, 'genreIds' | 'year' | 'rating'>,
  target: SimilarTarget,
  placement: Placement,
  lengths: { recommendations: number; similar: number }
): number {
  const w = SIMILAR_WEIGHTS
  const own = new Set(target.genreIds)
  const theirs = candidate.genreIds ?? []
  const shared = theirs.filter((id) => own.has(id)).length
  const genreShare = own.size > 0 ? shared / own.size : 0
  const years = target.year && candidate.year ? Math.abs(Number(target.year) - Number(candidate.year)) : null
  const era = years === null ? 0 : years <= ERA_NEAR ? 1 : years <= ERA_FAR ? 0.5 : 0
  const rating = Math.min(Math.max((candidate.rating - 5) / 5, 0), 1)
  return (
    w.recommendation * listShare(placement.recommendation, lengths.recommendations) +
    w.similar * listShare(placement.similar, lengths.similar) +
    w.genres * genreShare +
    w.era * era +
    w.rating * rating
  )
}

/**
 * Whether a candidate may be in the row at all, whatever its score:
 * - of the page's form (sameForm): an animated title only for an animated one, a documentary only for a
 *   documentary, and the other way round (Zootopia is in TMDB's similar list for Iron Man; a viewer of one rarely
 *   wants the other, and the catalogue fill keeps the same rule);
 * - a title found only in TMDB's similar list must share a genre with the page: that list matches on keywords
 *   alone often enough to offer a drama for a superhero film. A recommended title is trusted as it is.
 */
export function isSimilarCandidate(candidate: Pick<TmdbItem, 'genreIds'>, target: Pick<SimilarTarget, 'genreIds'>, recommended: boolean): boolean {
  const theirs = candidate.genreIds ?? []
  const own = new Set(target.genreIds)
  if (own.size > 0 && theirs.length > 0 && !sameForm(target.genreIds, theirs)) return false
  return recommended || own.size === 0 || theirs.some((id) => own.has(id))
}

/**
 * TMDB's recommended and similar titles as one list, each once, best score first (similarityScore); titles of
 * equal score keep the order they first appear in (recommendations before similar). The page's own title, titles
 * of the other kind and titles isSimilarCandidate turns away are left out. Filtering to what the provider has comes
 * after, in relatedRows.
 */
export function rankSimilar(target: SimilarTarget & { id: number }, recommendations: readonly TmdbItem[], similar: readonly TmdbItem[]): TmdbItem[] {
  const lengths = { recommendations: recommendations.length, similar: similar.length }
  const entries = new Map<number, { item: TmdbItem; order: number; placement: Placement }>()
  const note = (list: readonly TmdbItem[], field: keyof Placement): void =>
    list.forEach((item, index) => {
      if (item.id === target.id || item.kind !== target.kind) return
      const entry = entries.get(item.id) ?? { item, order: entries.size, placement: { recommendation: -1, similar: -1 } }
      if (entry.placement[field] < 0) entry.placement[field] = index
      entries.set(item.id, entry)
    })
  note(recommendations, 'recommendation')
  note(similar, 'similar')
  return [...entries.values()]
    .filter((entry) => isSimilarCandidate(entry.item, target, entry.placement.recommendation >= 0))
    .map((entry) => ({ ...entry, score: similarityScore(entry.item, target, entry.placement, lengths) }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map((entry) => entry.item)
}

/**
 * The provider's titles to fill the row with when TMDB's lists hold too few the provider has: titles of the page's
 * kind sharing at least half of its genres (rounded up: one of two, two of three), by TMDB's genres from the
 * catalogue facts Home already reads for its genre rows (useGenreRails: the 1500 best rated titles, so no request
 * here), of the page's form (sameForm: no cartoon or documentary for a live-action film), most shared genres first,
 * then best rated. Adult titles are never in the facts.
 */
export function catalogueFill(
  pool: readonly VodItem[],
  facts: ReadonlyMap<string, TitleFacts>,
  target: Pick<SimilarTarget, 'kind' | 'genreIds'>
): VodItem[] {
  const own = movieGenreIds(target.kind, target.genreIds)
  const wanted = new Set(own)
  if (wanted.size === 0) return []
  const needed = Math.ceil(wanted.size / 2)
  const kind: VodItem['kind'] = target.kind === 'tv' ? 'series' : 'vod'
  return pool
    .flatMap((item) => {
      if (item.kind !== kind || item.adult) return []
      const genres = facts.get(titleKey(item))?.genres ?? []
      if (!sameForm(own, genres)) return []
      const shared = genres.filter((id) => wanted.has(id)).length
      return shared >= needed ? [{ item, shared }] : []
    })
    .sort((a, b) => b.shared - a.shared || (b.item.rating ?? -1) - (a.item.rating ?? -1))
    .map(({ item }) => item)
}
