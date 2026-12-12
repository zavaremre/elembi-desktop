import type { Sport } from '../shared/types'

/**
 * The day's real fixtures: which matches exist, when they start and whether
 * they are on, the part a panel's guide gets wrong (a magazine taken for a
 * match, a youth game or a replay marked live). Which channel shows a match
 * still comes from the guide (matchFixtures), as the guide is right about what
 * is on where.
 *
 * They come from the app's own Worker, shared with the mobile app, which reads
 * ESPN's scoreboard and API-Sports on a schedule and serves every sport of a
 * day as one list. The API-Sports key stays in the Worker; the app sends it
 * nothing but the date. Everything read from it is checked, and a feed that
 * fails leaves the guide's own reading in place.
 */

/** One fixture as the app needs it, whatever feed it came from. */
export interface FeedFixture {
  id: string
  sport: Sport
  /** Every name the feed gives each side (full, short, place), the first the one to show. */
  home: string[]
  away: string[]
  homeLogo: string | null
  awayLogo: string | null
  start: number
  state: 'pre' | 'in' | 'post'
  /** The minute or period while it is on ("67'", "HT"), as the feed writes it. */
  clock: string | null
  score: { home: string; away: string } | null
  /** The competition, when the feed names it. */
  league: string | null
}

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null
const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim() : null)
const array = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

const STATES = new Set(['pre', 'in', 'post'])
/* The feed's sports; "combat" and "other" are the guide's own words and never come from it. */
const FEED_SPORTS: ReadonlySet<string> = new Set<Sport>([
  'football',
  'basketball',
  'volleyball',
  'tennis',
  'handball',
  'motorsport',
  'americanFootball',
  'hockey',
  'baseball'
])

export const SPORTS_FEED_URL = 'https://elembi-sports.elembi-demo-content.workers.dev'

/** Turkey keeps UTC+3 all year, and the Worker files each day by Turkish time. */
const TURKEY_OFFSET_MS = 3 * 3600_000

const DAY_MS = 24 * 3600_000

/** Every sport's fixtures of the Turkish day of the given time. */
export function sportsFeedUrl(at: number): string {
  const day = new Date(at + TURKEY_OFFSET_MS).toISOString().slice(0, 10)
  return `${SPORTS_FEED_URL}/fixtures?date=${day}`
}

/**
 * The days the Sports page reads around the given time: today's and tomorrow's for the matches, and
 * yesterday's for the games still on after midnight and those channels show again the next day.
 */
export function sportsFeedUrls(at: number): string[] {
  return [at - DAY_MS, at, at + DAY_MS].map(sportsFeedUrl)
}

/** The Worker's answer read into fixtures; anything not shaped as expected is skipped, never trusted. */
export function parseFeedFixtures(body: unknown): FeedFixture[] {
  if (!isObject(body)) return []
  const names = (value: unknown): string[] =>
    array(value)
      .map(text)
      .filter((name): name is string => name !== null)
  const fixtures: FeedFixture[] = []
  for (const item of array(body.fixtures)) {
    if (!isObject(item)) continue
    const id = text(item.id)
    const sport = text(item.sport)
    const home = names(item.home)
    const away = names(item.away)
    const start = typeof item.start === 'number' ? item.start : NaN
    const state = text(item.state)
    if (!id || !sport || !FEED_SPORTS.has(sport) || !home.length || !away.length) continue
    if (!Number.isFinite(start) || !state || !STATES.has(state)) continue
    const score = isObject(item.score) ? item.score : null
    const homeScore = score ? text(score.home) : null
    const awayScore = score ? text(score.away) : null
    fixtures.push({
      id,
      sport: sport as Sport,
      home,
      away,
      homeLogo: httpsUrl(item.homeLogo),
      awayLogo: httpsUrl(item.awayLogo),
      start,
      state: state as FeedFixture['state'],
      clock: text(item.clock),
      score: homeScore !== null && awayScore !== null ? { home: homeScore, away: awayScore } : null,
      league: text(item.league)
    })
  }
  return fixtures
}

/* A logo goes straight into an <img>, so only an https address is taken from the feed. */
function httpsUrl(value: unknown): string | null {
  const url = text(value)
  return url && /^https:\/\//i.test(url) ? url : null
}
