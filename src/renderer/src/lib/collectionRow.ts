import type { TmdbItem } from '@shared/types'

/**
 * A film page's film series row ("Örümcek Adam Serisi"): the series' other films the provider has, in release
 * order, with the next one first and marked "Sıradaki" once the viewer has watched or started the page's film.
 * Pure, so the phones (packages/core) and Android TV (Kotlin) can port it line for line.
 */

/** Where the viewer is with a title: never played, played part of the way, or watched to the end. */
export type WatchState = 'none' | 'started' | 'finished'

/*
 * TMDB names a series in Turkish as "Örümcek Adam [Seri]" or "Oyuncak Hikayesi Koleksiyonu", and in English as
 * "Spider-Man Collection"; a Turkish interface reads "Örümcek Adam Serisi" either way. An English interface keeps
 * TMDB's own name.
 */
const TR_SERIES_SUFFIX = /\s*(?:\[\s*seri\s*\]|koleksiyonu|serisi|collection)\s*$/iu

/** TMDB's name of a film series as the row's title in the interface's language. */
export function collectionTitle(name: string, lang: 'tr' | 'en'): string {
  const trimmed = name.trim()
  if (lang !== 'tr') return trimmed
  const base = trimmed.replace(TR_SERIES_SUFFIX, '').trim()
  return base ? `${base} Serisi` : trimmed
}

/**
 * Release order: by release date ("2002-05-01"), the year when a date is missing, a film not out yet (no date
 * at all) last; films of the same date keep TMDB's order.
 */
export function orderCollection<T extends Pick<TmdbItem, 'releaseDate' | 'year'>>(parts: readonly T[]): T[] {
  const dateOf = (part: T): string => part.releaseDate || (part.year ? `${part.year}-99-99` : '9999-99-99')
  return parts
    .map((part, index) => ({ part, index }))
    .sort((a, b) => dateOf(a.part).localeCompare(dateOf(b.part)) || a.index - b.index)
    .map(({ part }) => part)
}

export interface CollectionRow {
  /** The row's films, the page's own film left out; the next film first when there is one. */
  items: TmdbItem[]
  /** The film marked "Sıradaki", or null. */
  nextId: number | null
}

/**
 * The series row of the film `currentId`:
 * - the series' films in release order (orderCollection), only those the provider has (decision 2026-12-10), the
 *   page's own film left out (it is the page);
 * - when the viewer has started or finished the page's film, the first film released after it that the provider
 *   has and the viewer has not finished is "Sıradaki" and goes first (Spider-Man watched: Spider-Man 2). A film
 *   not started, or the last of the series, has none.
 */
export function collectionRow(
  parts: readonly TmdbItem[],
  currentId: number,
  isPlayable: (item: TmdbItem) => boolean,
  watchState: (item: TmdbItem) => WatchState
): CollectionRow {
  const ordered = orderCollection(parts.filter((part) => part.kind === 'movie'))
  const at = ordered.findIndex((part) => part.id === currentId)
  const playable = ordered.filter((part) => part.id !== currentId && isPlayable(part))
  if (at < 0 || watchState(ordered[at]) === 'none') return { items: playable, nextId: null }
  const next = ordered.slice(at + 1).find((part) => isPlayable(part) && watchState(part) !== 'finished') ?? null
  if (!next) return { items: playable, nextId: null }
  return { items: [next, ...playable.filter((part) => part.id !== next.id)], nextId: next.id }
}

/** The film a series' film page puts forward, and what it is to the page's own. */
export interface SeriesFilm {
  item: TmdbItem
  /** To watch before the page's: the one that opens the series, or a later one; else the film after it or before it. */
  role: 'first' | 'earlier' | 'next' | 'previous'
}

/**
 * The card of the page's film series, so that a film of one always shows another the provider has:
 * - "Önce ilk filmi izle" for a later film the viewer has not started: the earliest film released before it that they
 *   have not finished;
 * - else the next film they have not finished: the first film of a series, or one they already chose to watch;
 * - else the film just before it, and for the first film the one just after, whatever was watched.
 */
export function seriesFilm(
  parts: readonly TmdbItem[],
  currentId: number,
  isPlayable: (item: TmdbItem) => boolean,
  watchState: (item: TmdbItem) => WatchState
): SeriesFilm | null {
  const ordered = orderCollection(parts.filter((part) => part.kind === 'movie'))
  const at = ordered.findIndex((part) => part.id === currentId)
  if (at < 0) return null
  const before = ordered.slice(0, at).filter(isPlayable)
  const after = ordered.slice(at + 1).filter(isPlayable)
  const isUnfinished = (part: TmdbItem): boolean => watchState(part) !== 'finished'

  const earlier = watchState(ordered[at]) === 'none' ? before.find(isUnfinished) : undefined
  if (earlier) return { item: earlier, role: earlier.id === ordered[0].id ? 'first' : 'earlier' }
  const next = after.find(isUnfinished)
  if (next) return { item: next, role: 'next' }
  const previous = before[before.length - 1]
  if (previous) return { item: previous, role: 'previous' }
  return after[0] ? { item: after[0], role: 'next' } : null
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

/**
 * The names a provider may file a series' films under besides TMDB's, by the film's place in the series: panels
 * number sequels after the first film's name ("Felekten Bir Gece 2", "The Hangover II", "The Hangover Part II")
 * while TMDB names them on their own ("Felekten Bir Gece Daha", "Hangover 3: Felekten Bir Gece"), so the series
 * row found none of them. The first film's names (title, original, Turkish) are the bases; the provider's year must
 * still agree, so a numbered remake is not taken. Keyed by TMDB id. Mobile: core collectionRow.ts, same rule.
 */
export function collectionPartNames(parts: readonly TmdbItem[]): Map<number, string[]> {
  const ordered = orderCollection(parts.filter((part) => part.kind === 'movie'))
  const first = ordered[0]
  const names = new Map<number, string[]>()
  if (!first) return names
  const bases = [
    ...new Set(
      [first.title, first.originalTitle, first.catalogueTitle].map((name) => name?.trim() ?? '').filter((name) => name !== '')
    )
  ]
  ordered.forEach((part, index) => {
    const number = index + 1
    const roman = ROMAN[number]
    if (number === 1 || !roman) return
    names.set(part.id, bases.flatMap((base) => [`${base} ${number}`, `${base} ${roman}`, `${base} Part ${roman}`]))
  })
  return names
}
