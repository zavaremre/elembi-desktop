import type { Channel, Favorite, Progress, RecentChannel, VodItem, WatchHistory } from '@shared/types'

/*
 * Until the viewer says they are over 18 (decision 2026-12-19), adult entries appear nowhere mixed: Home's rows
 * and hero, search and its suggestions, Continue Watching, favourites, platform pages, the All grids and the last
 * channel. Their own categories stay in Films, Series and Live TV, behind the question. The same rules as the
 * phones' adultFilter.ts and liveQueries.ts.
 */

type Marked = { adult?: boolean }

/** The list as mixed places may show it: everything once confirmed, else without adult entries. */
export function withoutAdult<T extends Marked>(items: T[], confirmed: boolean): T[] {
  if (confirmed || !items.some((item) => item.adult)) return items
  return items.filter((item) => !item.adult)
}

/**
 * Categories every entry of which is adult. They keep their chip (or Live TV row) behind the question; a mixed
 * category keeps only what shows.
 */
export function adultGroups(items: readonly (Marked & { group: string })[]): Set<string> {
  const plain = new Set<string>()
  const adult = new Set<string>()
  for (const item of items) (item.adult ? adult : plain).add(item.group)
  for (const group of plain) adult.delete(group)
  return adult
}

/** What the catalogue says about entries, for rows kept by id or name (progress, favourites, recent channels). */
export interface AdultCatalogue {
  channels: readonly Channel[]
  vod: readonly VodItem[]
  series: readonly VodItem[]
}

/** Ids and names of the adult entries, built once per catalogue. */
export interface AdultIndex {
  channels: Set<number>
  vod: Set<number>
  seriesIds: Set<number>
  seriesNames: Set<string>
}

const nameKey = (name: string): string => name.toLocaleLowerCase('tr').trim()

export function adultIndex({ channels, vod, series }: AdultCatalogue): AdultIndex {
  const adultSeries = series.filter((item) => item.adult)
  return {
    channels: new Set(channels.filter((item) => item.adult).map((item) => item.id)),
    vod: new Set(vod.filter((item) => item.adult).map((item) => item.id)),
    seriesIds: new Set(adultSeries.map((item) => item.id)),
    seriesNames: new Set(adultSeries.map((item) => nameKey(item.name)))
  }
}

/**
 * A Continue Watching entry from an adult title: marked when it was played, and for entries kept before the mark,
 * by the catalogue (a film by its id, a series by its name, as progress keeps the episode's id).
 */
export function isAdultProgress(item: Progress, index: AdultIndex): boolean {
  if (item.adult) return true
  if (item.kind === 'live') return index.channels.has(item.id)
  if (item.kind === 'vod') return index.vod.has(item.id)
  return index.seriesNames.has(nameKey(item.title))
}

/** A favourite of an adult entry; a TMDB title is never one (adult titles are never looked up there). */
export function isAdultFavorite(row: Pick<Favorite, 'kind' | 'id'>, index: AdultIndex): boolean {
  if (row.kind === 'live') return index.channels.has(row.id)
  if (row.kind === 'vod') return index.vod.has(row.id)
  if (row.kind === 'series') return index.seriesIds.has(row.id)
  return false
}

export function isAdultRecent(entry: RecentChannel, index: AdultIndex): boolean {
  return index.channels.has(entry.id)
}

/** What was watched, as mixed places may show it. */
export function historyWithoutAdult(history: WatchHistory, index: AdultIndex, confirmed: boolean): WatchHistory {
  if (confirmed) return history
  return {
    titles: history.titles.filter((item) => !isAdultProgress(item, index)),
    channels: history.channels.filter((entry) => !isAdultRecent(entry, index))
  }
}
