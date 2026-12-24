import type { Translate } from '@/i18n'
import type { Match, Sport } from '@shared/types'
import { matchDay } from './fmt'
import { competitionRank, isRecorded, type BoardEntry } from './sportBoard'

/*
 * What the Sport page (board "Spor 2 · Öne çıkan") takes out of the guide's games: the one in the large card, the
 * next few beside it, and the day's games under them by the view and the sport chosen.
 */

/** Which games stand under the band: today's, tomorrow's, or those shown again. */
export type SportView = 'today' | 'tomorrow' | 'replays'

/** The order of the sport chips; a sport with nothing in the view has none. */
const SPORTS: readonly Sport[] = [
  'football',
  'basketball',
  'volleyball',
  'tennis',
  'handball',
  'motorsport',
  'americanFootball',
  'hockey',
  'baseball',
  'combat',
  'other'
]

/** Games beside the large card. */
export const NEXT_COUNT = 5
const MINUTE_MS = 60_000
const HOUR_MINUTES = 60
/** A game on another day this many hours away is said by its day, a nearer one by the hours, midnight or not. */
const DAY_FROM_HOURS = 6
const EVENING_HOUR = 17

/** Midnight at the start of the day [days] after the one [now] falls on, in local time. */
function dayStart(now: number, days: number): number {
  const date = new Date(now)
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return date.getTime()
}

const isToCome = (entry: BoardEntry, now: number): boolean => entry.start > now && !isRecorded(entry.match)

const byStart = (a: BoardEntry, b: BoardEntry): number =>
  a.start - b.start || competitionRank(a.league, a.country) - competitionRank(b.league, b.country)

const byCompetition = (a: BoardEntry, b: BoardEntry): number =>
  competitionRank(a.league, a.country) - competitionRank(b.league, b.country) || a.start - b.start

/**
 * The game in the large card: a live one the feed vouches for, then any live one, then one still held up before its
 * start, each by competition; with none on now the next to come. Never a replay.
 */
export function featuredEntry(entries: readonly BoardEntry[], now: number): BoardEntry | null {
  const live = entries.filter((entry) => entry.live).sort(byCompetition)
  const isAwaited = (entry: BoardEntry): boolean => entry.match.clock === 'awaited'
  return (
    live.find((entry) => entry.match.verified && !isAwaited(entry)) ??
    live.find((entry) => !isAwaited(entry)) ??
    live[0] ??
    entries.filter((entry) => isToCome(entry, now)).sort(byStart)[0] ??
    null
  )
}

/** The next games to come, over midnight too, without the one in the large card. */
export function nextEntries(entries: readonly BoardEntry[], now: number, featured: BoardEntry | null): BoardEntry[] {
  return entries
    .filter((entry) => isToCome(entry, now) && entry.key !== featured?.key)
    .sort(byStart)
    .slice(0, NEXT_COUNT)
}

/** The games of a view: replays only in their own, through the guide's end. */
export function viewEntries(entries: readonly BoardEntry[], view: SportView, now: number): BoardEntry[] {
  const tomorrow = dayStart(now, 1)
  const after = dayStart(now, 2)
  if (view === 'replays') return entries.filter((entry) => isRecorded(entry.match))
  const games = entries.filter((entry) => !isRecorded(entry.match))
  if (view === 'today') return games.filter((entry) => entry.live || entry.start < tomorrow)
  return games.filter((entry) => !entry.live && entry.start >= tomorrow && entry.start < after)
}

/** The replays on now or starting before midnight, for the block under today's games. */
export function todayReplays(entries: readonly BoardEntry[], now: number): BoardEntry[] {
  const tomorrow = dayStart(now, 1)
  return viewEntries(entries, 'replays', now).filter((entry) => entry.start < tomorrow)
}

/** The sports a view has games of, each with how many, in the chips' order. */
export function sportCounts(entries: readonly BoardEntry[]): { sport: Sport; count: number; live: number }[] {
  return SPORTS.flatMap((sport) => {
    const own = entries.filter((entry) => entry.sport === sport)
    return own.length ? [{ sport, count: own.length, live: own.filter((entry) => entry.live).length }] : []
  })
}

/** Whether what is left of the day is all in the evening ("Bu akşam" rather than "Günün devamı"). */
export function isAllEvening(entries: readonly BoardEntry[]): boolean {
  return entries.every((entry) => new Date(entry.start).getHours() >= EVENING_HOUR)
}

/** Whether a time falls on the day after [now]'s. */
export function isTomorrow(time: number, now: number): boolean {
  return time >= dayStart(now, 1) && time < dayStart(now, 2)
}

export type StartsIn = { unit: 'minutes' | 'hours'; count: number } | { unit: 'day' }

/** How far away a start is, as a short line says it: in minutes under an hour, then in hours, then by its day. */
export function startsIn(start: number, now: number): StartsIn {
  const minutes = Math.max(1, Math.ceil((start - now) / MINUTE_MS))
  if (minutes < HOUR_MINUTES) return { unit: 'minutes', count: minutes }
  const hours = Math.round(minutes / HOUR_MINUTES)
  return start < dayStart(now, 1) || hours < DAY_FROM_HOURS ? { unit: 'hours', count: hours } : { unit: 'day' }
}

/** The same as the page says it: "18 dk sonra", "2 sa sonra", "yarın", or the date. */
export function startsText(start: number, now: number, t: Translate): string {
  const away = startsIn(start, now)
  if (away.unit === 'day') return isTomorrow(start, now) ? t('time.tomorrow').toLocaleLowerCase(t('locale')) : matchDay(start, t)
  return t(away.unit === 'minutes' ? 'sport.inMinutes' : 'sport.inHours', { n: away.count })
}

/** A game as it is shared: who plays, in what, when and where. */
export function matchShareText(match: Match, competition: string, when: string): string {
  return [`${match.home} – ${match.away}`, competition, `${when}, ${match.channelName}`].join('\n')
}
