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

/** The film to watch before the page's: `isFirst` when it opens the series. */
export interface EarlierFilm {
  item: TmdbItem
  isFirst: boolean
}

/**
 * "Önce ilk filmi izle": for a later film of a series, the earliest film released before it that the provider has and
 * the viewer has not finished. None for the first film, and none once the viewer has started the page's own film:
 * they chose where to begin.
 */
export function earlierFilm(
  parts: readonly TmdbItem[],
  currentId: number,
  isPlayable: (item: TmdbItem) => boolean,
  watchState: (item: TmdbItem) => WatchState
): EarlierFilm | null {
  const ordered = orderCollection(parts.filter((part) => part.kind === 'movie'))
  const at = ordered.findIndex((part) => part.id === currentId)
  if (at <= 0 || watchState(ordered[at]) !== 'none') return null
  const item = ordered.slice(0, at).find((part) => isPlayable(part) && watchState(part) !== 'finished')
  return item ? { item, isFirst: item.id === ordered[0].id } : null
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
