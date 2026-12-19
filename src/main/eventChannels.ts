import type { Match } from '../shared/types'
import type { FeedFixture } from './fixtureFeed'
import { detectSport, parseFixture } from './fixtures'
import { matchClock } from './matchFixtures'
import { channelCountry } from './officialSchedule'
import { pairedWords, withAliases } from './teamAliases'
import { teamWords } from './teamNames'

/**
 * Matches a provider names in a channel's own name rather than in a guide: the event and pay-per-view
 * channels many panels rename for each game ("UK: EPL 01: Arsenal vs Chelsea 20:00", "DAZN EVENT 03 |
 * Bayern - Dortmund 20:30", "USA | NBA 05: Lakers @ Celtics 7:30 PM"). Such channels have no guide at all,
 * so the game is read from the name, its hour in the channel's country, and checked against the feed.
 *
 * Ported from the mobile app (packages/core eventChannels.ts), which is the reference for the rules.
 */

type NamedChannel = {
  id: number
  name: string
  logo: string | null
  group: string
  country?: string | null
}

/** An hour in a name: "20:00", "20.45", "7:30 PM", "21:00 Uhr". */
const HOUR = /(?<![\d:.])(\d{1,2})[:.](\d{2})(?![\d:.])\s*(am|pm)?/giu
/** A country tag before the name: "UK:", "DE |", "[US]", "ᵁᴷ". */
const COUNTRY_TAG = /^\s*(?:[[(]\s*[A-Za-z]{2,4}\s*[\])]|[A-Za-z]{2,4}(?:-[A-Za-z]{2})?\s*[:|])\s*/u
/** Where a label ends and the game begins: "EPL 01: …", "DAZN EVENT 03 | …", "PPV 2 - UFC …". */
const LABEL_END = /\s*(?::|\|)\s+/u
/** Where a hour is read in, by a channel's country; a channel with none is the viewer's own time. */
const ZONES: Record<string, string> = {
  uk: 'Europe/London',
  ie: 'Europe/Dublin',
  de: 'Europe/Berlin',
  at: 'Europe/Vienna',
  ch: 'Europe/Zurich',
  fr: 'Europe/Paris',
  be: 'Europe/Brussels',
  nl: 'Europe/Amsterdam',
  es: 'Europe/Madrid',
  it: 'Europe/Rome',
  pt: 'Europe/Lisbon',
  pl: 'Europe/Warsaw',
  gr: 'Europe/Athens',
  ro: 'Europe/Bucharest',
  bg: 'Europe/Sofia',
  al: 'Europe/Tirane',
  yu: 'Europe/Belgrade',
  se: 'Europe/Stockholm',
  dk: 'Europe/Copenhagen',
  no: 'Europe/Oslo',
  az: 'Asia/Baku',
  ar: 'Asia/Riyadh',
  us: 'America/New_York',
  ca: 'America/Toronto',
  tr: 'Europe/Istanbul'
}
const HOUR_MS = 3600_000
/** A named hour is the game's when it falls this far around now: an event channel names today's game. */
const BACK_MS = 6 * HOUR_MS
const AHEAD_MS = 30 * HOUR_MS
/** How far the feed's kick-off may be from the hour the name gives (a name rounds, or gives the build-up's). */
const NAMED_SLACK_MS = 45 * 60_000
/** How long an event channel's game runs from kick-off at most: football with its stoppages, a basketball game. */
const GAME_MS = 150 * 60_000

/** The UTC offset of [zone] at [at], in milliseconds; 0 where the zone is unknown. */
function zoneOffset(zone: string | null, at: number): number {
  if (!zone) return -new Date(at).getTimezoneOffset() * 60_000
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric'
    }).formatToParts(new Date(at))
    const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0)
    const local = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'))
    return local - Math.floor(at / 60_000) * 60_000
  } catch {
    return 0
  }
}

/** The time nearest [now] (in the window an event channel names) at [hour]:[minute] in [zone]. */
export function namedHour(hour: number, minute: number, zone: string | null, now: number): number | null {
  const offset = zoneOffset(zone, now)
  const localNow = new Date(now + offset)
  const base = Date.UTC(
    localNow.getUTCFullYear(),
    localNow.getUTCMonth(),
    localNow.getUTCDate(),
    hour,
    minute
  )
  const candidates = [-1, 0, 1].map((day) => base + day * 24 * HOUR_MS - offset)
  const fits = candidates.filter((at) => at >= now - BACK_MS && at <= now + AHEAD_MS)
  return fits.sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0] ?? null
}

/** The last hour a name gives, as hours and minutes on a 24-hour clock. */
function hourIn(name: string): { hour: number; minute: number } | null {
  let found: { hour: number; minute: number } | null = null
  for (const match of name.matchAll(HOUR)) {
    let hour = Number(match[1])
    const minute = Number(match[2])
    const half = match[3]?.toLowerCase()
    if (half === 'pm' && hour < 12) hour += 12
    if (half === 'am' && hour === 12) hour = 0
    if (hour <= 23 && minute <= 59) found = { hour, minute }
  }
  return found
}

/** The game a channel's name gives: its sides, competition and the label before them. */
export type NamedGame = { home: string; away: string; league: string | null; label: string | null }

/**
 * The game in a channel's name, or null for a channel's own name ("Sky Sport Bundesliga 1", "DAZN EVENT
 * 01" between games, "EXXEN SPORTS 1 (Mac saati Aktif olur)"): the name, or what follows its label, read
 * as a guide title is.
 */
export function gameInName(name: string): NamedGame | null {
  const bare = name.replace(COUNTRY_TAG, '')
  const pieces = bare.split(LABEL_END)
  for (let index = 0; index < pieces.length; index++) {
    const rest = pieces.slice(index).join(': ')
    const parsed = parseFixture(rest)
    if (!parsed) continue
    const label = index > 0 ? pieces.slice(0, index).join(' ').trim() : null
    return { home: parsed.home, away: parsed.away, league: parsed.league ?? label, label }
  }
  return null
}

const sideWords = (name: string) =>
  new Set([
    ...withAliases(teamWords([name]), [name]),
    ...[...pairedWords(name)].filter((word) => word.length >= 5)
  ])
const names = (side: ReadonlySet<string>, fixtureSide: readonly string[]) => {
  const words = withAliases(teamWords(fixtureSide), fixtureSide)
  return [...side].some((word) => words.has(word))
}

/** The feed's game with both sides a name gives, either way round, nearest the hour it gives (if any). */
function feedGame(game: NamedGame, fixtures: readonly FeedFixture[], at: number | null, now: number) {
  const home = sideWords(game.home)
  const away = sideWords(game.away)
  const fits = fixtures.filter(
    (fixture) =>
      ((names(home, fixture.home) && names(away, fixture.away)) ||
        (names(home, fixture.away) && names(away, fixture.home))) &&
      (at === null
        ? fixture.start >= now - BACK_MS && fixture.start <= now + AHEAD_MS
        : Math.abs(fixture.start - at) <= NAMED_SLACK_MS)
  )
  return fits.sort((a, b) => Math.abs(a.start - (at ?? now)) - Math.abs(b.start - (at ?? now)))[0] ?? null
}

/**
 * The matches the provider's channel names give. A game is kept when its name gives an hour, or when the
 * feed has the two sides around now; the feed's game then gives the names, kick-off, score and logos.
 */
export function eventChannelMatches(
  channels: readonly NamedChannel[],
  fixtures: readonly FeedFixture[],
  now: number,
  until: number
): Match[] {
  const matches: Match[] = []
  for (const channel of channels) {
    const game = gameInName(channel.name)
    if (!game) continue
    const hour = hourIn(channel.name)
    const country = channelCountry(channel.name) ?? channel.country?.toLowerCase() ?? null
    const zone = country ? (ZONES[country === 'gb' ? 'uk' : country] ?? null) : null
    const at = hour ? namedHour(hour.hour, hour.minute, zone, now) : null
    const fixture = feedGame(game, fixtures, at, now)
    const start = fixture?.start ?? at
    if (start === null || start > until) continue
    const stop = start + GAME_MS
    // Over by the feed's word or by the clock; on from kick-off, whatever the feed last saw.
    if (fixture?.state === 'post' || now >= stop) continue
    const live = now >= start
    const sport = fixture?.sport ?? detectSport(game.league ?? '', channel.name, channel.group) ?? 'other'
    matches.push({
      channelId: channel.id,
      channelName: channel.name,
      channelLogo: channel.logo,
      league: fixture?.league ?? game.league ?? channel.group,
      sport,
      home: fixture?.home[0] ?? game.home,
      away: fixture?.away[0] ?? game.away,
      start,
      stop,
      live,
      clock:
        live && (sport === 'football' || sport === 'other')
          ? matchClock(Math.floor((now - start) / 60_000))
          : null,
      tag: live ? 'live' : 'scheduled',
      score: fixture?.score ?? null,
      homeLogo: fixture?.homeLogo ?? null,
      awayLogo: fixture?.awayLogo ?? null,
      verified: fixture !== null
    })
  }
  return matches
}

/** Kick-offs this near with the same sides are one game. */
const SAME_GAME_MS = 20 * 60_000

/**
 * The event channels' matches beside the others: one the others already have becomes another channel of
 * it, the rest are matches of their own.
 */
export function withEventMatches(matches: readonly Match[], events: readonly Match[]): Match[] {
  const merged = matches.map((match) => ({ ...match, alternatives: [...(match.alternatives ?? [])] }))
  const own: Match[] = []
  for (const event of events) {
    const home = sideWords(event.home)
    const away = sideWords(event.away)
    const same = merged.find(
      (match) =>
        Math.abs(match.start - event.start) <= SAME_GAME_MS &&
        [...home].some((word) => sideWords(match.home).has(word)) &&
        [...away].some((word) => sideWords(match.away).has(word))
    )
    if (!same) own.push(event)
    else if (
      same.channelId !== event.channelId &&
      !same.alternatives.some((o) => o.channelId === event.channelId)
    )
      same.alternatives.push({ channelId: event.channelId, channelName: event.channelName })
  }
  return [...merged, ...own]
}
