import type { Genre, TitleFacts, VodItem } from '@shared/types'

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
 * stays in the first row it fits. `ranked` is expected best first.
 */
export function buildGenreRails(
  genres: readonly Genre[],
  ranked: readonly VodItem[],
  facts: ReadonlyMap<string, TitleFacts>
): GenreRail[] {
  const shown = new Set<string>()
  const rails: GenreRail[] = []
  for (const genre of genres) {
    if (genre.kind !== 'movie' || genre.id === TV_MOVIE_GENRE) continue
    const items: VodItem[] = []
    for (const item of ranked) {
      if (items.length === GENRE_RAIL_SIZE) break
      const key = titleKey(item)
      if (shown.has(key) || !facts.get(key)?.genres.includes(genre.id)) continue
      items.push(item)
    }
    if (items.length < GENRE_RAIL_MIN) continue
    for (const item of items) shown.add(titleKey(item))
    rails.push({ genre, items })
  }
  return rails
}
