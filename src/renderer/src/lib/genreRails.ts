import type { Genre, TitleFacts, VodItem } from '@shared/types'
import type { TitleGroups } from './titleGroups'

/** A row's worth: enough to scroll through before "See all". */
export const GENRE_RAIL_SIZE = 20
/**
 * Fewer than this and a genre's row is left out: a few posters and "See all"
 * across a full-width row read as broken, as they did on the TV while TMDB's
 * answers were still arriving.
 */
export const GENRE_RAIL_MIN = 8
/** TMDB's "TV Movie" is a format rather than a genre anyone browses by. */
export const TV_MOVIE_GENRE = 10770

export interface GenreRail {
  genre: Genre
  items: VodItem[]
}

export const titleKey = (item: VodItem): string => `${item.kind}-${item.id}`

/** Best rated first; a title the provider gave no rating goes to the back. */
export function byRating(a: VodItem, b: VodItem): number {
  return (b.rating ?? -1) - (a.rating ?? -1)
}

/**
 * One row per TMDB movie genre, in TMDB's own order, of the provider's best
 * rated titles, with no title in two rows. Most titles carry several genres,
 * so read alone each row repeated the posters of the rows above it; each title
 * stays in the first row it fits, whichever of its copies is met first.
 * `ranked` is expected best first.
 */
export function buildGenreRails(
  genres: readonly Genre[],
  ranked: readonly VodItem[],
  facts: ReadonlyMap<string, TitleFacts>,
  groups: TitleGroups
): GenreRail[] {
  const shown = new Set<string>()
  const rails: GenreRail[] = []
  for (const genre of genres) {
    if (genre.kind !== 'movie' || genre.id === TV_MOVIE_GENRE) continue
    const inRow = new Map<string, VodItem>()
    for (const item of ranked) {
      if (inRow.size === GENRE_RAIL_SIZE) break
      if (!facts.get(titleKey(item))?.genres.includes(genre.id)) continue
      const title = groups.keyOf(item)
      if (shown.has(title) || inRow.has(title)) continue
      inRow.set(title, item)
    }
    if (inRow.size < GENRE_RAIL_MIN) continue
    for (const title of inRow.keys()) shown.add(title)
    rails.push({ genre, items: [...inRow.values()] })
  }
  return rails
}
