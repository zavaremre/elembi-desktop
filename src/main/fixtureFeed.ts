import type { FeedCredit, MatchClock, Sport } from '../shared/types'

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
  /**
   * The competition's country as an ISO 3166 code ("th" for Thailand's FA Cup), when the feed gives one: a
   * `leagueCountry` code or API-Sports' flag address (`leagueFlag`, ".../flags/th.svg"). None for a cup
   * of several countries (UEFA) and for a feed that sends neither.
   */
  leagueCountry?: string | null
  /** A home nation that plays apart from its country, ISO 3166-2 lower case ("gb-eng"); none elsewhere. */
  leagueRegion?: string | null
  /** When the Worker read this fixture's source; a list from before 2026-12-17 has only the list's. */
  readAt?: number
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

/** The Turkish day a time falls on, as the feed names it: "2026-12-24". */
export const turkishDay = (at: number): string => new Date(at + TURKEY_OFFSET_MS).toISOString().slice(0, 10)

/**
 * Every sport's fixtures of the Turkish day of the given time. It says that this app names the sources that ask for
 * it (parseFeedCredits): without that, the Worker leaves their listings out.
 */
export function sportsFeedUrl(at: number): string {
  return `${SPORTS_FEED_URL}/fixtures?date=${turkishDay(at)}&credits=1`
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
    const leagueCountry = countryCode(item.leagueCountry) ?? flagCountry(item.leagueFlag)
    const leagueRegion = text(item.leagueRegion)
    const readAt = typeof item.readAt === 'number' && Number.isFinite(item.readAt) ? item.readAt : null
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
      league: text(item.league),
      ...(leagueCountry ? { leagueCountry } : {}),
      ...(leagueRegion && /^[a-z]{2}-[a-z]{2,3}$/i.test(leagueRegion) ? { leagueRegion: leagueRegion.toLowerCase() } : {}),
      ...(readAt !== null ? { readAt } : {})
    })
  }
  return fixtures
}

const CREDITS_MAX = 5
const CREDIT_NAME_MAX = 40

/** The sources a day's answer asks to be named with, each once; one without a short name and an https page is ignored. */
export function parseFeedCredits(body: unknown): FeedCredit[] {
  if (!isObject(body)) return []
  const credits = new Map<string, FeedCredit>()
  for (const item of array(body.credits)) {
    if (!isObject(item)) continue
    const name = text(item.name)?.trim()
    const url = httpsUrl(item.url)
    if (!name || name.length > CREDIT_NAME_MAX || /\p{C}/u.test(name) || !url || credits.has(name)) continue
    credits.set(name, { name, url })
  }
  return [...credits.values()].slice(0, CREDITS_MAX)
}

/** The days' sources in one line, each once. */
export function joinCredits(days: readonly FeedCredit[][]): FeedCredit[] {
  const byName = new Map(days.flat().map((credit) => [credit.name, credit]))
  return [...byName.values()].slice(0, CREDITS_MAX)
}

const countryCode = (value: unknown): string | null => {
  const code = text(value)
  return code && /^[a-z]{2}$/i.test(code) ? code.toLowerCase() : null
}
const flagCountry = (value: unknown): string | null => /\/flags\/([a-z]{2})\.svg$/i.exec(httpsUrl(value) ?? '')?.[1]?.toLowerCase() ?? null

/** When the Worker last read the sources of a day's list (the oldest of them); null when it does not say. */
export function feedReadAt(body: unknown): number | null {
  return isObject(body) && typeof body.readAt === 'number' && Number.isFinite(body.readAt) ? body.readAt : null
}

/** When each sport's source was read ("readAts": { football, basketball, … }); empty from an older Worker. */
export function feedReadAts(body: unknown): Partial<Record<Sport, number>> {
  const read: Partial<Record<Sport, number>> = {}
  if (!isObject(body) || !isObject(body.readAts)) return read
  for (const [sport, at] of Object.entries(body.readAts)) {
    if (FEED_SPORTS.has(sport) && typeof at === 'number' && Number.isFinite(at)) read[sport as Sport] = at
  }
  return read
}

/**
 * When a fixture's own source was read: its own readAt, else its sport's from the list, else the list's
 * (the oldest source's), so a fresh basketball minute is not taken for a stale football one.
 */
export function fixtureReadAt(fixture: FeedFixture, readAts: Partial<Record<Sport, number>>, listReadAt: number | null): number | null {
  return fixture.readAt ?? readAts[fixture.sport] ?? listReadAt
}

/** A list older than this no longer tells the minute: the game has moved on since. */
export const FEED_STALE_MS = 20 * 60_000
/**
 * How long a game of each sport can last from kick-off, breaks and overtime included; past it a game the
 * stale list still calls "in" is over. Tennis and motorsport have no such bound and keep the list's word.
 */
const LONGEST_MS: Partial<Record<Sport, number>> = {
  football: 135 * 60_000,
  basketball: 170 * 60_000,
  volleyball: 170 * 60_000,
  handball: 120 * 60_000,
  hockey: 200 * 60_000,
  americanFootball: 260 * 60_000,
  baseball: 260 * 60_000
}
/** Football's regular end, its stoppage time allowed, and the end of extra time with penalties. */
const FOOTBALL_REGULAR_END = 100
const FOOTBALL_EXTRA_END = 135
/** A football game in extra time may run this long from kick-off, penalties included. */
const FOOTBALL_EXTRA_LONGEST_MS = 170 * 60_000

const HALF_TIME = /^\s*(HT|İY|IY)\s*$/i

/** A football clock as the feed writes it ("73'", "90'+6'"): its minute and the time added to it. */
function footballReading(clock: string): { minute: number; added: number } | null {
  const read = /^(\d{1,3})'?(?:\s*\+\s*(\d{1,2}))?/.exec(clock.trim())
  return read ? { minute: Number(read[1]), added: Number(read[2] ?? 0) } : null
}

/** A football clock read ("73'", "90'+6'", "HT" as 45): the minute with its added time, and whether extra time is on. */
function footballMinute(clock: string | null): { minute: number; extraTime: boolean } | null {
  if (!clock) return null
  if (HALF_TIME.test(clock)) return { minute: 45, extraTime: false }
  const read = footballReading(clock)
  return read ? { minute: read.minute + read.added, extraTime: read.minute > 90 } : null
}

const MINUTE_MS = 60_000
/** The last minute of each half and of each half of extra time: the clock stops somewhere past it. */
const PERIOD_ENDS = [45, 90, 105, 120]
/** How long half-time or added time, which end at no known minute, is told after it was read. */
const PAUSED_CLOCK_MS = 5 * MINUTE_MS
/** Kick-offs are often a few minutes late; a game read as not begun this long after its hour is held up. */
const LATE_KICKOFF_MS = 5 * MINUTE_MS

/**
 * Where a game past its kick-off is, by the feed's own word alone. The minutes since kick-off do not tell it: a
 * late start and the length of the break are not known. A football minute runs on from when it was read, up to the
 * end of its half; what comes after (added time, the break, the second half) is not known until the next reading.
 * A game still not begun in a list read well after its hour is awaited. Otherwise null: it is on, no more is known.
 */
export function feedClock(fixture: FeedFixture, now: number): MatchClock {
  const { readAt, sport, state, clock } = fixture
  if (readAt === undefined) return null
  const age = Math.max(0, now - readAt)
  if (age > FEED_STALE_MS) return null
  if (state === 'pre') return readAt - fixture.start >= LATE_KICKOFF_MS ? 'awaited' : null
  if (state !== 'in' || sport !== 'football' || !clock) return null
  const isRecent = age <= PAUSED_CLOCK_MS
  if (HALF_TIME.test(clock)) return isRecent ? 'halftime' : null
  const read = footballReading(clock)
  const end = read && PERIOD_ENDS.find((minute) => minute >= read.minute)
  if (!read || !end) return null
  if (read.added > 0 || read.minute === end) return isRecent ? { minute: read.minute, added: read.added > 0 } : null
  const minute = read.minute + Math.floor(age / MINUTE_MS)
  return minute <= end ? { minute, added: false } : null
}

/**
 * The fixtures as they stand now, from a list read at readAt: the Worker can fall behind (a source that
 * failed or ran out of its quota), and its "in" with "90'+6'" then stays for hours. In a list older than
 * FEED_STALE_MS a game on keeps no minute (it would be a wrong one), and is over once its minute, moved on by
 * the list's age, is past the end of play, or its sport's longest game has passed since kick-off.
 */
export function settleStaleFixtures(fixtures: readonly FeedFixture[], readAt: (fixture: FeedFixture) => number | null, now: number): FeedFixture[] {
  return fixtures.map((fixture) => {
    if (fixture.state !== 'in') return fixture
    const read = readAt(fixture)
    const age = read === null ? 0 : now - read
    if (age <= FEED_STALE_MS) return fixture
    const clock = fixture.sport === 'football' ? footballMinute(fixture.clock) : null
    const longest = clock?.extraTime ? FOOTBALL_EXTRA_LONGEST_MS : LONGEST_MS[fixture.sport]
    const over =
      (longest !== undefined && now - fixture.start > longest) ||
      (clock !== null && clock.minute + age / 60_000 > (clock.extraTime ? FOOTBALL_EXTRA_END : FOOTBALL_REGULAR_END))
    return over ? { ...fixture, state: 'post', clock: null } : { ...fixture, clock: null }
  })
}

/* A logo goes straight into an <img>, so only an https address is taken from the feed. */
function httpsUrl(value: unknown): string | null {
  const url = text(value)
  return url && /^https:\/\//i.test(url) ? url : null
}
