import type { Match, Sport, UnplacedMatch } from '@shared/types'

/*
 * The Sport page's list: every game of the day (decisions 2026-12-17), the ones on the provider's channels
 * playable, the rest as information with their broadcasters. Grouped by kick-off and competition, filtered
 * by sport, day and the page's chips, and laid out flat for a windowed list.
 */

/** The page's chips: every game, only the provider's, only those on now. */
export type BoardFilter = 'all' | 'provider' | 'live'

type EntryBase = { key: string; start: number; sport: Sport; league: string; live: boolean }
export type BoardEntry = (EntryBase & { kind: 'match'; match: Match }) | (EntryBase & { kind: 'unplaced'; item: UnplacedMatch })

export type BoardGroup = { key: string; start: number; league: string; live: boolean; entries: BoardEntry[] }

export type BoardItem = { kind: 'header'; key: string; group: BoardGroup } | { kind: 'entry'; key: string; entry: BoardEntry }

/** A game the feed has not yet called on, though its kick-off has passed, is taken as on for this long. */
const LIVE_GUESS_MS = 105 * 60_000

const isRecorded = (match: Match): boolean => match.tag === 'replay' || match.tag === 'highlights'

/** Whether a provider's match is being played now: on air, and not a tape. */
export const isMatchLive = (match: Match, now: number): boolean => match.start <= now && match.stop > now && !isRecorded(match)

/** Whether a game no channel carries is on now: the feed says so, or its kick-off has just passed. */
export const isUnplacedLive = (item: UnplacedMatch, now: number): boolean =>
  item.live || (item.start <= now && now - item.start < LIVE_GUESS_MS)

/** The provider's matches and the games without a channel as one list; what is over is left out. */
export function boardEntries(matches: readonly Match[], unplaced: readonly UnplacedMatch[], now: number): BoardEntry[] {
  const entries: BoardEntry[] = []
  for (const match of matches) {
    if (match.stop <= now) continue
    entries.push({
      kind: 'match',
      key: `m|${match.channelId}|${match.start}|${match.home}|${match.away}`,
      start: match.start,
      sport: match.sport,
      league: match.league,
      live: isMatchLive(match, now),
      match
    })
  }
  for (const item of unplaced) {
    entries.push({
      kind: 'unplaced',
      key: `u|${item.id}`,
      start: item.start,
      sport: item.sport,
      league: item.league ?? '',
      live: isUnplacedLive(item, now),
      item
    })
  }
  return entries
}

/** What the chips and the day leave of the list. */
export function filterEntries(
  entries: readonly BoardEntry[],
  filter: BoardFilter,
  sport: Sport | null,
  onDay: (entry: BoardEntry) => boolean
): BoardEntry[] {
  return entries.filter(
    (entry) =>
      (sport === null || entry.sport === sport) &&
      onDay(entry) &&
      (filter === 'all' || (filter === 'provider' ? entry.kind === 'match' : entry.live))
  )
}

const homeOf = (entry: BoardEntry): string => (entry.kind === 'match' ? entry.match.home : entry.item.home)

/**
 * The entries by kick-off and competition, in kick-off order; within a group the playable games first,
 * then by home side. A channel's ten games of a day are ten rows.
 */
export function groupEntries(entries: readonly BoardEntry[], collator: Intl.Collator): BoardGroup[] {
  const groups = new Map<string, BoardGroup>()
  for (const entry of entries) {
    const key = `${entry.start}|${entry.league.toLocaleLowerCase('tr')}`
    const group = groups.get(key)
    if (group) {
      group.entries.push(entry)
      group.live ||= entry.live
    } else groups.set(key, { key, start: entry.start, league: entry.league, live: entry.live, entries: [entry] })
  }
  const playableFirst = (a: BoardEntry, b: BoardEntry): number =>
    (a.kind === 'match' ? 0 : 1) - (b.kind === 'match' ? 0 : 1) || collator.compare(homeOf(a), homeOf(b))
  return [...groups.values()]
    .map((group) => ({ ...group, entries: [...group.entries].sort(playableFirst) }))
    .sort((a, b) => a.start - b.start || collator.compare(a.league, b.league))
}

/** The groups as one flat list of headers and rows, for the windowed list. */
export function flattenGroups(groups: readonly BoardGroup[]): BoardItem[] {
  return groups.flatMap((group): BoardItem[] => [
    { kind: 'header', key: `h|${group.key}`, group },
    ...group.entries.map((entry): BoardItem => ({ kind: 'entry', key: entry.key, entry }))
  ])
}

/** The header "now" jumps to: the first group with a game on, else the first still to come; -1 for none. */
export function nowItemIndex(items: readonly BoardItem[], now: number): number {
  const live = items.findIndex((item) => item.kind === 'header' && item.group.live)
  if (live >= 0) return live
  return items.findIndex((item) => item.kind === 'header' && item.group.start >= now)
}

/** Where each item starts, and after the last one the list's whole height. */
export function offsetsOf(heights: readonly number[]): number[] {
  const offsets = [0]
  for (const height of heights) offsets.push((offsets.at(-1) ?? 0) + height)
  return offsets
}

/** The items [from, to) that cross the band [top, bottom), measured from the list's own top. */
export function visibleRange(offsets: readonly number[], top: number, bottom: number): [number, number] {
  const count = offsets.length - 1
  if (count <= 0 || bottom <= 0) return [0, 0]
  // The first item whose end is below the band's top.
  let low = 0
  let high = count
  while (low < high) {
    const middle = (low + high) >> 1
    if ((offsets[middle + 1] ?? 0) <= top) low = middle + 1
    else high = middle
  }
  let to = low
  while (to < count && (offsets[to] ?? 0) < bottom) to += 1
  return [low, to]
}
