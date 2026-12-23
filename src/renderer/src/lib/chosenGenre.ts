import type { DiscoverFilters, Genre } from '@shared/types'

/**
 * The genre Discover is about when it was opened from a genre tile or a genre row: exactly one, and nothing
 * typed. The page is then named after it, as the phones' and TVs' genre pages are.
 */
export function chosenGenre(filters: Pick<DiscoverFilters, 'kind' | 'genreIds' | 'query'>, genres: readonly Genre[]): Genre | null {
  if (filters.query.trim() || filters.genreIds.length !== 1) return null
  return genres.find((genre) => genre.kind === filters.kind && genre.id === filters.genreIds[0]) ?? null
}
