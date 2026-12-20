import type { MediaKind } from './types'

/** TMDB's "Animation", the same id for films and series. */
export const ANIMATION_GENRE = 16
/** TMDB's "Documentary", the same id for films and series. */
export const DOCUMENTARY_GENRE = 99
/**
 * Genres that say what a title is rather than what it is about: an animated or documentary title is offered as
 * related only to a title of the same form, and a fiction or live-action title only to its own (related rows).
 */
export const FORM_GENRES: readonly number[] = [ANIMATION_GENRE, DOCUMENTARY_GENRE]

/** Whether two titles' genres agree on every form genre above: both animated or neither, both documentaries or neither. */
export function sameForm(a: readonly number[], b: readonly number[]): boolean {
  return FORM_GENRES.every((genre) => a.includes(genre) === b.includes(genre))
}

/*
 * Series carry TMDB's TV genres, a few of which fold two movie genres into one ("Action & Adventure"). Where a
 * series has to be compared with films (Home's genre rows, a related row filled from the catalogue), it is read as
 * both halves; the TV-only ones (news, talk, reality, soap) have no film genre to match.
 */
const TV_TO_MOVIE: Record<number, number[]> = {
  10759: [28, 12],
  10765: [878, 14],
  10768: [10752],
  10762: [10751]
}
const TV_ONLY = new Set([10763, 10764, 10766, 10767])

/** A title's TMDB genres as movie genre ids: a film's as they are, a series' mapped as above. */
export function movieGenreIds(kind: MediaKind, ids: readonly number[]): number[] {
  if (kind === 'movie') return [...ids]
  const out = new Set<number>()
  for (const id of ids) {
    if (TV_ONLY.has(id)) continue
    for (const mapped of TV_TO_MOVIE[id] ?? [id]) out.add(mapped)
  }
  return [...out]
}
