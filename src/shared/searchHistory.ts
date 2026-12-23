import type { SearchHistoryChange, SearchHistoryEntry } from './types'

/*
 * The searches typed lately, shown while the search field is empty. The rule is elembi-mobile's (packages/core
 * searchHistory.ts), read by the main process, which keeps them, and by the interface, which shows them.
 */

/** As on the phones: enough to come back to, few enough to read at a glance. */
export const SEARCH_HISTORY_KEEP = 10

/** One spelling per search (core search.ts normalizeForSearch): case, Turkish letters, accents and marks set aside. */
export const normalizeForSearch = (text: string): string =>
  text
    .replace(/[İIı]/g, 'i')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** The searches with this one on top. One already there, however it was written, moves up under its latest wording. */
export function rememberSearch(
  entries: readonly SearchHistoryEntry[],
  query: string,
  at: number,
  keep: number = SEARCH_HISTORY_KEEP
): SearchHistoryEntry[] {
  const typed = query.trim()
  const folded = normalizeForSearch(typed)
  if (!folded) return [...entries]
  const rest = entries.filter((entry) => normalizeForSearch(entry.query) !== folded)
  return [{ query: typed, at }, ...rest].sort((a, b) => b.at - a.at).slice(0, keep)
}

/**
 * The searches after a change. A search put back ("Geri al") that has been made again since keeps its newer place:
 * the oldest go in first, and one with a newer row under its words stays out.
 */
export function changedSearches(rows: readonly SearchHistoryEntry[], { remove, add }: SearchHistoryChange): SearchHistoryEntry[] {
  const removed = new Set(remove.map(normalizeForSearch))
  const left = rows.filter((row) => !removed.has(normalizeForSearch(row.query)))
  return [...add]
    .sort((a, b) => a.at - b.at)
    .reduce<SearchHistoryEntry[]>((entries, { query, at }) => {
      const folded = normalizeForSearch(query)
      const hasNewer = entries.some((entry) => entry.at > at && normalizeForSearch(entry.query) === folded)
      return hasNewer ? entries : rememberSearch(entries, query, at)
    }, left)
}

/** A row from the file or from the window, checked before it is kept or shown. */
export function isSearchHistoryEntry(value: unknown): value is SearchHistoryEntry {
  if (typeof value !== 'object' || value === null) return false
  const row = value as Partial<Record<keyof SearchHistoryEntry, unknown>>
  return typeof row.query === 'string' && row.query.trim().length > 0 && typeof row.at === 'number' && Number.isFinite(row.at)
}
