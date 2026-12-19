import type { TmdbItem } from '@shared/types'

/** How many of a director's films the row holds at most. */
export const DIRECTOR_FILMS_MAX = 20

/**
 * A film page's "Yönetmenin diğer filmleri": the director's films the provider has (decisions 2026-12-10, only
 * what can be played is offered), the page's own film left out, best known first as TMDB's list comes,
 * twenty at most. Empty when the provider has none, and the row is then not drawn.
 */
export function directorRow(films: readonly TmdbItem[], currentId: number, isPlayable: (item: TmdbItem) => boolean): TmdbItem[] {
  return films.filter((film) => film.id !== currentId && film.kind === 'movie' && isPlayable(film)).slice(0, DIRECTOR_FILMS_MAX)
}
