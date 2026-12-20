import type { Match, Sport } from '@shared/types'

/*
 * The Sport page's list: every game of the day on the provider's channels (decisions 2026-12-17: games the
 * provider does not carry are not shown), each once on all its channels (main sportDay.ts mergeSameGames).
 * Filtered by sport, day and the page's chips, in sections (on now, then by kick-off hour) laid out as lines of
 * cards for a windowed list.
 */

/**
 * The page's chips: the games themselves (live and to come), only those on now, or the day's replays
 * (decisions 2026-12-19: a game shown again is never mixed into the day's games).
 */
export type BoardFilter = 'all' | 'live' | 'replays'

type EntryBase = {
  key: string
  start: number
  sport: Sport
  league: string
  /** The competition's country (ISO 3166, "th"), when the feed gives one. */
  country: string | null
  live: boolean
}
export type BoardEntry = EntryBase & { match: Match }

/** A game shown again, or its highlights. */
export const isRecorded = (match: Match): boolean => match.tag === 'replay' || match.tag === 'highlights'

/**
 * When a replay's game aired live, for "Canlısı 20:30" / "Canlısı dün 21:45": its kick-off and whether that was
 * on an earlier day than the showing; null when nothing tells.
 */
export function airedOf(match: Match): { at: number; earlierDay: boolean } | null {
  const aired = match.airedAt
  if (aired === undefined || aired >= match.start) return null
  return { at: aired, earlierDay: new Date(aired).toDateString() !== new Date(match.start).toDateString() }
}

/** Whether a provider's match is being played now: on air, and not a tape. */
export const isMatchLive = (match: Match, now: number): boolean => match.start <= now && match.stop > now && !isRecorded(match)

/** The provider's matches as the list's entries; what is over is left out. */
export function boardEntries(matches: readonly Match[], now: number): BoardEntry[] {
  return matches
    .filter((match) => match.stop > now)
    .map((match) => ({
      key: `${match.channelId}|${match.start}|${match.home}|${match.away}`,
      start: match.start,
      sport: match.sport,
      league: match.league,
      country: match.leagueCountry ?? null,
      live: isMatchLive(match, now),
      match
    }))
}

/** Whether an entry belongs to a chip's view. */
function inFilter(entry: BoardEntry, filter: BoardFilter): boolean {
  if (filter === 'live') return entry.live
  if (filter === 'replays') return isRecorded(entry.match)
  return !isRecorded(entry.match)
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
      inFilter(entry, filter)
  )
}

/**
 * The sport chips to show for a day and a chip: those the chip leads to games of, in [order]; the chosen sport stays
 * though it has none there, so the viewer can leave it.
 */
export function chipSports(entries: readonly BoardEntry[], filter: BoardFilter, chosen: Sport | null, order: readonly Sport[]): Sport[] {
  return order.filter((sport) => sport === chosen || entries.some((entry) => entry.sport === sport && inFilter(entry, filter)))
}

/*
 * Which competitions lead a kick-off slot of hundreds of games: Turkey's, then the European cups, then the
 * big five leagues (and the NBA), then the rest. A name alone can mislead ("FA Cup" is Thailand's too,
 * "Premier League" a dozen countries'), so where the feed gives the country it decides.
 */
const TURKISH = /s[üu]per lig|(?<!\p{L})1\. lig|t[üu]rkiye|trendyol|tff|(?<!\p{L})(bsl|kbsl|tbl)(?!\p{L})|efeler|sultanlar|ziraat/iu
const EUROPEAN =
  /^(uefa|cev|ehf|fiba europe)|champions league|şampiyonlar ligi|europa (conference )?league|avrupa ligi|konferans ligi|conference league|euroleague|eurocup|nations league|uluslar ligi|european championship|world cup|dünya kupası/iu
/** Continental cups of other confederations, which share the European cups' names. */
const OTHER_CONTINENT = /^(afc|caf|concacaf|conmebol|ofc|asian|african|arab)|copa libertadores|copa sudamericana/i
const TOP_LEAGUES: { name: RegExp; country: string }[] = [
  { name: /^premier league$/i, country: 'gb' },
  { name: /^fa cup$/i, country: 'gb' },
  { name: /^(la ?liga|laliga|primera división)$/i, country: 'es' },
  { name: /^serie a$/i, country: 'it' },
  { name: /^bundesliga$/i, country: 'de' },
  { name: /^ligue 1$/i, country: 'fr' },
  { name: /^nba$/i, country: 'us' }
]
const ENGLAND = new Set(['gb', 'en', 'uk'])

/** 0 Turkey, 1 Europe's cups and the world's, 2 the big leagues, 3 the rest; lower comes first. */
export function competitionRank(league: string, region: string | null): number {
  // "gb-eng" is England's: its country decides here.
  const country = region?.includes('-') ? region.slice(0, 2) : region
  if (country === 'tr' || (country === null && TURKISH.test(league))) return 0
  if (!OTHER_CONTINENT.test(league) && EUROPEAN.test(league) && (country === null || country === 'eu' || country === 'world')) return 1
  const top = TOP_LEAGUES.find((item) => item.name.test(league.trim()))
  if (top) {
    // Without the country a name is believed only for the leagues no other country calls theirs.
    // Britain's leagues are England's: Wales's and Scotland's "Premier League" are not the big one.
    const english = top.country === 'gb' && country !== null && ENGLAND.has(country) && (region === null || region === country || region === 'gb-eng')
    const own = country === null ? !/premier league|fa cup|serie a/i.test(league) : english || (top.country !== 'gb' && country === top.country)
    if (own) return 2
  }
  return 3
}


/**
 * The card's measures in the design's px (P2 · Saha çizgileri), times the card unit --sk: the field 150, the body
 * 14 + names 2 x 20 + 2 + 10 + competition 15 + 10 + button 34 + 16 = 141, the 1 px border twice; 18 between two
 * cards and two lines; a section's heading.
 */
export const POSTER = { field: 150, body: 141, height: 293, gap: 18, heading: 64 } as const

/** The card unit in px: the design's px up to a 1440 window, growing with the page's --u past it (1.33 at 1920). */
export const posterUnit = (unit: number): number => Math.max(1, (unit * 1920) / 1440)

/** The list's columns at a window width: four from 1440, three from 1200 (a 1280 window), two below. */
export function boardColumns(windowWidth: number): number {
  if (windowWidth >= 1440) return 4
  if (windowWidth >= 1200) return 3
  return 2
}

/**
 * A part of the list under one heading spanning the width: the games on now ("Şimdi canlı"), the replays on air
 * ("Şimdi yayında"), or games still to come from [from] to [to] (one kick-off hour, or a few quiet hours together).
 */
export type BoardSection = {
  key: string
  kind: 'live' | 'onAir' | 'time'
  /** The first and the last kick-off in it. */
  from: number
  to: number
  entries: BoardEntry[]
}

/** A heading, or one line of cards: as many as the list has columns, the section's last line what is left. */
export type BoardItem = { kind: 'header'; key: string; section: BoardSection } | { kind: 'row'; key: string; entries: BoardEntry[] }

/** The clock hour a time falls in, in the viewer's time zone. */
const hourOf = (time: number): number => {
  const date = new Date(time)
  date.setMinutes(0, 0, 0)
  return date.getTime()
}

/**
 * The entries as the list's sections (decisions 2026-12-20, P2 cards): what is on now first (games live, or in the
 * replays' view the replays already on air), then the rest by kick-off hour. An hour with fewer games than a line has
 * cards runs on with the next hours under one heading ("13:00 – 15:45") until a line is full, so no heading stands
 * over a line of one card and three gaps; each card shows its own kick-off. Within a section by hour, then
 * Turkey → Europe's cups → big leagues → the rest (competitionRank), then kick-off, competition and home side.
 */
export function boardSections(entries: readonly BoardEntry[], now: number, collator: Intl.Collator, columns: number): BoardSection[] {
  const across = Math.max(1, Math.floor(columns))
  const rank = new Map(entries.map((entry) => [entry, competitionRank(entry.league, entry.country)]))
  const order = (a: BoardEntry, b: BoardEntry): number =>
    hourOf(a.start) - hourOf(b.start) ||
    (rank.get(a) ?? 3) - (rank.get(b) ?? 3) ||
    a.start - b.start ||
    collator.compare(a.league, b.league) ||
    collator.compare(a.match.home, b.match.home)
  const onNow = (entry: BoardEntry): boolean => entry.live || (isRecorded(entry.match) && entry.start <= now)
  const section = (kind: BoardSection['kind'], list: BoardEntry[]): BoardSection => {
    const from = Math.min(...list.map((entry) => entry.start))
    return { key: kind === 'time' ? `t|${from}` : kind, kind, from, to: Math.max(...list.map((entry) => entry.start)), entries: list }
  }

  const sections: BoardSection[] = []
  const current = entries.filter(onNow)
  if (current.length) {
    const live = current.some((entry) => entry.live)
    sections.push(section(live ? 'live' : 'onAir', [...current].sort((a, b) => (rank.get(a) ?? 3) - (rank.get(b) ?? 3) || order(a, b))))
  }

  const hours = new Map<number, BoardEntry[]>()
  for (const entry of entries) {
    if (onNow(entry)) continue
    const hour = hourOf(entry.start)
    const list = hours.get(hour)
    if (list) list.push(entry)
    else hours.set(hour, [entry])
  }
  let pending: BoardEntry[] = []
  for (const hour of [...hours.keys()].sort((a, b) => a - b)) {
    pending.push(...(hours.get(hour) ?? []))
    if (pending.length >= across) {
      sections.push(section('time', pending.sort(order)))
      pending = []
    }
  }
  if (pending.length) sections.push(section('time', pending.sort(order)))
  return sections
}

/** The sections as one flat list of headings and lines of cards, for the windowed list. */
export function flattenSections(sections: readonly BoardSection[], columns: number): BoardItem[] {
  const across = Math.max(1, Math.floor(columns))
  return sections.flatMap((section): BoardItem[] => {
    const lines: BoardItem[] = [{ kind: 'header', key: `h|${section.key}`, section }]
    for (let i = 0; i < section.entries.length; i += across) {
      const entries = section.entries.slice(i, i + across)
      lines.push({ kind: 'row', key: entries.map((entry) => entry.key).join('+'), entries })
    }
    return lines
  })
}

/** The heading "now" jumps to: what is on now, else the first still to come; -1 for none. */
export function nowItemIndex(items: readonly BoardItem[], now: number): number {
  const current = items.findIndex((item) => item.kind === 'header' && item.section.kind !== 'time')
  if (current >= 0) return current
  return items.findIndex((item) => item.kind === 'header' && item.section.to >= now)
}

/** What a card says in its middle, under the score or the kick-off. */
export type PosterState =
  | { kind: 'live'; clock: Match['clock'] }
  | { kind: 'upcoming' }
  | { kind: 'recorded'; tag: 'replay' | 'highlights'; aired: { at: number; earlierDay: boolean } | null }

/** A card's state: live with its minute, still to come, or a replay (or highlights) with when the game aired. */
export function posterState(entry: BoardEntry): PosterState {
  const { match } = entry
  if (match.tag === 'replay' || match.tag === 'highlights') return { kind: 'recorded', tag: match.tag, aired: airedOf(match) }
  if (entry.live) return { kind: 'live', clock: match.clock }
  return { kind: 'upcoming' }
}

/** A side's letters on its plate when there is no crest: "Real Madrid" RM, "Galatasaray" GAL, "Miami" MIA. */
export function teamInitials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N} ]+/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
  const letters = words.length > 1 ? words.slice(0, 3).map((word) => [...word][0] ?? '').join('') : [...(words[0] ?? '')].slice(0, 3).join('')
  // Turkish capitals only for a Turkish name: "Miami" is MIA, "Kasımpaşa" KAS, "İstanbulspor" İST.
  return letters.toLocaleUpperCase(/[çğıİöşüÇĞÖŞÜ]/.test(name) ? 'tr' : 'en')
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
