import { knownBudget } from '@shared/budget'
import { catalogueKey } from '@shared/catalogueKey'
import { movieGenreIds } from '@shared/genres'
import { originOf, type Origin } from '@shared/origin'
import { splitTitleYear } from '@shared/title'
import type { CatalogueFact, Genre, VodItem } from '@shared/types'
import type { FactsByTitle } from './catalogueFacts'
import { TV_MOVIE_GENRE } from './genreRails'
import type { TitleGroups } from './titleGroups'
import { plausibleYear } from './yearRange'

/** The adult titles, the one choice among the genres that TMDB does not give. */
export const ADULT = 'adult'
/** A TMDB genre id, or the adult titles. */
export type Category = number | typeof ADULT

/** What a page lists: films, series, or a platform's films and series together. */
export type BrowseKind = VodItem['kind'] | 'both'

export type SortField = 'added' | 'score' | 'name' | 'budget'
export type SortDirection = 'asc' | 'desc'

export interface BrowseSort {
  field: SortField
  direction: SortDirection
}

/** The direction a viewer who picks an order means; the first one offered. */
export const FIRST_DIRECTION: Record<SortField, SortDirection> = { added: 'desc', score: 'desc', name: 'asc', budget: 'desc' }

/** A page's order: null is "Hepsi", none chosen, and the list stays as it opens. */
export type SortChoice = BrowseSort | null

/** How a list opens, the newest first. */
const OPENING_ORDER: BrowseSort = { field: 'added', direction: 'desc' }

export interface Facet<Value extends string | number = string | number> {
  value: Value
  label: string
  count: number
}

/** How far the lookups for a page's titles have come. */
export interface LookupProgress {
  known: number
  total: number
}

/* An adult title has no facts, only the year in its name, which takes long enough to read to be kept. */
const yearsInNames = new WeakMap<VodItem, number | null>()

function yearInName(item: VodItem): number | null {
  const kept = yearsInNames.get(item)
  if (kept !== undefined) return kept
  const { year } = splitTitleYear(item.name)
  yearsInNames.set(item, year)
  return year
}

/** A title's release year: TMDB's, else the one in the provider's name; null when neither says. */
export function titleYear(item: VodItem, facts: FactsByTitle, thisYear: number): number | null {
  const year = item.adult ? yearInName(item) : (facts.get(catalogueKey(item))?.year ?? null)
  return plausibleYear(year, thisYear)
}

/** What a film cost in dollars: 'unknown' where nobody says, an adult film among them; null while it is not looked up. */
export function filmCost(item: VodItem, facts: FactsByTitle): number | 'unknown' | null {
  if (item.adult) return 'unknown'
  const asked = facts.get(catalogueKey(item))?.budget ?? null
  return asked === null ? null : (knownBudget(asked) ?? 'unknown')
}

/** The genres a page files a title under. TV Movie is a format rather than a genre anyone browses by. */
export function titleGenres(item: VodItem, facts: FactsByTitle, kind: BrowseKind): number[] {
  const genres = facts.get(catalogueKey(item))?.genres ?? []
  /* Films and series on one page share the films' genres: TMDB files series under broader ones of its own. */
  const filed = kind === 'both' ? movieGenreIds(item.kind === 'series' ? 'tv' : 'movie', genres) : genres
  return filed.includes(TV_MOVIE_GENRE) ? filed.filter((id) => id !== TV_MOVIE_GENRE) : filed
}

/** The page's genre names, by id. */
export function genreNames(genres: readonly Genre[], kind: BrowseKind): Map<number, string> {
  const listed = kind === 'series' ? 'tv' : 'movie'
  return new Map(genres.filter((genre) => genre.kind === listed).map((genre) => [genre.id, genre.name]))
}

/** How many titles carry each value. A title's copies count once, and one of them is enough to carry it. */
function titlesPer<Value>(
  items: readonly VodItem[],
  groups: TitleGroups,
  valuesOf: (item: VodItem) => readonly Value[]
): Map<Value, number> {
  const titles = new Map<Value, Set<string>>()
  for (const item of items) {
    for (const value of valuesOf(item)) {
      const carriers = titles.get(value) ?? new Set()
      titles.set(value, carriers.add(groups.keyOf(item)))
    }
  }
  return new Map([...titles].map(([value, carriers]) => [value, carriers.size]))
}

/**
 * The genres among the titles with how many each has, in alphabetical order: ordered by count, the row would shuffle
 * under the pointer while titles are still looked up. The chosen one stays, even when nothing is left in it.
 */
export function genreFacets(
  items: readonly VodItem[],
  facts: FactsByTitle,
  groups: TitleGroups,
  { kind, names, chosen, collator }: { kind: BrowseKind; names: ReadonlyMap<number, string>; chosen: Category | null; collator: Intl.Collator }
): Facet<number>[] {
  const counts = titlesPer(items, groups, (item) => titleGenres(item, facts, kind))
  if (typeof chosen === 'number' && !counts.has(chosen)) counts.set(chosen, 0)
  return [...counts]
    .flatMap(([value, count]) => {
      const label = names.get(value)
      return label === undefined ? [] : [{ value, label, count }]
    })
    .sort((a, b) => collator.compare(a.label, b.label))
}

/** The countries among the titles, the busiest first; the chosen one stays, even when nothing is left in it. */
export function countryFacets(
  items: readonly VodItem[],
  groups: TitleGroups,
  { chosen, collator }: { chosen: string | null; collator: Intl.Collator }
): Facet<string>[] {
  const counts = titlesPer(items, groups, ({ country }) => (country ? [country] : []))
  if (chosen !== null && !counts.has(chosen)) counts.set(chosen, 0)
  return [...counts]
    .map(([value, count]) => ({ value, label: value, count }))
    .sort((a, b) => b.count - a.count || collator.compare(a.label, b.label))
}

/** Where a title comes from; null while it is not known, and for an adult title, which TMDB is never asked about. */
export const titleOrigin = (item: VodItem, facts: FactsByTitle): Origin | null =>
  originOf(facts.get(catalogueKey(item))?.originalLanguage)

/** Domestic and foreign among the titles, both also when nothing is in one of them: the page says what each is called. */
export function originCounts(items: readonly VodItem[], facts: FactsByTitle, groups: TitleGroups): Record<Origin, number> {
  const counts = titlesPer(items, groups, (item) => {
    const origin = titleOrigin(item, facts)
    return origin ? [origin] : []
  })
  return { domestic: counts.get('domestic') ?? 0, foreign: counts.get('foreign') ?? 0 }
}

/** By a number, titles without one last whichever way the order runs; the newest first among equals. */
function byNumber(titles: readonly VodItem[], direction: SortDirection, numberOf: (title: VodItem) => number | null): VodItem[] {
  const sign = direction === 'asc' ? 1 : -1
  return titles
    .map((title) => ({ title, value: numberOf(title) }))
    .sort((a, b) => {
      if (a.value === null && b.value === null) return b.title.added - a.title.added
      if (a.value === null) return 1
      if (b.value === null) return -1
      return sign * (a.value - b.value) || b.title.added - a.title.added
    })
    .map(({ title }) => title)
}

/** By the name the card shows, so that a provider's "029-" does not lead the list. */
function byName(titles: readonly VodItem[], direction: SortDirection, collator: Intl.Collator): VodItem[] {
  const sign = direction === 'asc' ? 1 : -1
  return titles
    .map((title) => ({ title, name: splitTitleYear(title.name).title }))
    .sort((a, b) => sign * collator.compare(a.name, b.name))
    .map(({ title }) => title)
}

/** The titles in the chosen order, or as the list opens when none is. */
export function sortTitles(
  titles: readonly VodItem[],
  sort: SortChoice,
  { facts, collator }: { facts: FactsByTitle; collator: Intl.Collator }
): VodItem[] {
  const { field, direction } = sort ?? OPENING_ORDER
  switch (field) {
    case 'added':
      return byNumber(titles, direction, (title) => title.added || null)
    case 'score':
      return byNumber(titles, direction, (title) => title.rating || null)
    case 'budget':
      return byNumber(titles, direction, (title) => knownBudget(facts.get(catalogueKey(title))?.budget))
    case 'name':
      return byName(titles, direction, collator)
  }
}

/** How many of the titles have been looked up. A title TMDB does not know counts as done; an adult one never counts. */
export function genreProgress(titles: readonly VodItem[], facts: FactsByTitle): LookupProgress {
  return progressOf(titles, facts, (fact) => fact.genres !== null)
}

/** How many of the films have had their budget asked for. */
export function budgetProgress(titles: readonly VodItem[], facts: FactsByTitle): LookupProgress {
  return progressOf(titles, facts, (fact) => fact.budget !== null)
}

/** How many of the titles have had the language they were made in looked up. */
export function originProgress(titles: readonly VodItem[], facts: FactsByTitle): LookupProgress {
  return progressOf(titles, facts, (fact) => fact.originalLanguage !== null)
}

function progressOf(titles: readonly VodItem[], facts: FactsByTitle, isDone: (fact: CatalogueFact) => boolean): LookupProgress {
  const progress: LookupProgress = { known: 0, total: 0 }
  for (const title of titles) {
    const fact = facts.get(catalogueKey(title))
    if (!fact) continue
    progress.total += 1
    if (isDone(fact)) progress.known += 1
  }
  return progress
}

/** The line under a poster: "2019 · Dram", whichever of the two is known; null when neither is. */
export function titleMeta(year: number | null, genre: string | undefined): string | null {
  return [year, genre].filter(Boolean).join(' · ') || null
}
