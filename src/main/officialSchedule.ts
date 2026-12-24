import type { Channel, EpgEntry, Sport } from '../shared/types'
import { asReplayTitle } from './fixtures'
import { MATCH_WINDOW_BACK_MS, readGuide } from './guideMatches'
import { qualityRank, type GuideMatch } from './matchFixtures'
import { foldName, programmeKind } from './teamNames'

/**
 * What the channels air, from outside the panel (the sports Worker reads it), carried beside the
 * day's fixtures: the channels' own listings (beIN SPORTS, S Sport Plus, Digiturk) and a bookmaker's
 * bulletin, which names the channel of each game still to be played. A panel's guide often lacks a match its
 * channel shows; these do not, so a match is put on the panel channel of the name they give, whatever the
 * panel's guide says.
 *
 * Ported from the mobile app (packages/core officialSchedule.ts), which is the reference for the rules.
 */
export interface ScheduleEntry {
  /** The source's name for the channel: "beIN SPORTS 1", "S Sport 2", "TRT SPOR". */
  channel: string
  start: number
  stop: number
  title: string
  description: string
  /**
   * From a list of the games to be played: the game itself at its kick-off, never a replay, with its sides
   * and (where the list knows it) its sport, and the competition as the description.
   */
  live?: boolean
  home?: string
  away?: string
  /** What it is a game of: a listed game's, and a replay's where its listing's competition tells it. */
  sport?: Sport
  /**
   * The country of the channel it names ("uk" for Sky Sports Main Event), for a broadcaster abroad; none is a
   * Turkish channel.
   */
  country?: string
  /**
   * The game shown again (the sports Worker's markReplays): its title says so, the feed's game of its sides was
   * played before it, or another listing aired it earlier. Never on a live game. With [home] and [away] where the
   * Worker vouches that it is a game of those two sides: it is then a match as it stands, its title never read.
   */
  replay?: boolean
}

type Json = Record<string, unknown>
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null
const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim() : null)

/** The sports a list names; "combat" and "other" are the guide's own words and never come from it. */
const LISTED_SPORTS: readonly Sport[] = [
  'football',
  'basketball',
  'volleyball',
  'tennis',
  'handball',
  'motorsport',
  'americanFootball',
  'hockey',
  'baseball'
]
const isSport = (value: unknown): value is Sport => LISTED_SPORTS.some((sport) => sport === value)

/** The listings in a feed answer; anything not shaped as expected is skipped. */
export function parseFeedSchedule(body: unknown): ScheduleEntry[] {
  if (!isObject(body) || !Array.isArray(body.schedule)) return []
  const entries: ScheduleEntry[] = []
  for (const item of body.schedule) {
    if (!isObject(item)) continue
    const channel = text(item.channel)
    const title = text(item.title)
    const { start, stop } = item
    if (!channel || !title || typeof start !== 'number' || typeof stop !== 'number' || stop <= start) continue
    const entry: ScheduleEntry = { channel, start, stop, title, description: text(item.description) ?? '' }
    const country = text(item.country)
    if (country) entry.country = country
    const home = text(item.home)
    const away = text(item.away)
    // A game is listed with both its sides; without them the entry is a programme like any other.
    if (item.live === true && home && away) {
      entry.live = true
      entry.home = home
      entry.away = away
      if (isSport(item.sport)) entry.sport = item.sport
    } else if (item.replay === true) {
      entry.replay = true
      // The Worker names a replay's sides only when it vouches for them; one alone says nothing.
      if (home && away) {
        entry.home = home
        entry.away = away
      }
      if (isSport(item.sport)) entry.sport = item.sport
    }
    entries.push(entry)
  }
  return entries
}

/**
 * The days' listings as one, each listing once under its key: the feed's days overlap, and a listing read again
 * takes the place of the one before. A listing is a channel's in its country at an hour under a title. No
 * country is a Turkish channel, and "Eurosport 1" with one title at one hour in Germany and in the Netherlands
 * is two listings, each for its own country's channel.
 */
export function joinSchedules(days: readonly (readonly ScheduleEntry[])[]): Map<string, ScheduleEntry> {
  const listings = new Map<string, ScheduleEntry>()
  for (const day of days)
    for (const entry of day) listings.set(`${entry.channel}|${entry.country ?? ''}|${entry.start}|${entry.title}`, entry)
  return listings
}

/**
 * Words of a channel's name that say how it is sent or where, not which channel it is: panels call the full
 * HD copy "BEIN SPORTS 1 FULL" too.
 */
const NOT_THE_CHANNEL = new Set(['tr', 'hd', 'fhd', 'uhd', 'sd', 'full', '4k', 'hevc', 'h265', 'raw', 'backup', 'yedek'])
/** A channel two names go by, as the one the panels use more ("SMART SPOR 2" is Spor Smart 2). */
const SAME_CHANNEL: [RegExp, string][] = [[/^smartspor/, 'sporsmart']]

/** Small capitals and superscripts the panels write tags in ("ᴴᴰ", "ᵁᴷ", "⁴ᴷ"), as plain letters. */
const SMALL_LETTERS: Record<string, string> = {
  ᴬ: 'A',
  ᴮ: 'B',
  ᴰ: 'D',
  ᴱ: 'E',
  ᴳ: 'G',
  ᴴ: 'H',
  ᴵ: 'I',
  ᴶ: 'J',
  ᴷ: 'K',
  ᴸ: 'L',
  ᴹ: 'M',
  ᴺ: 'N',
  ᴼ: 'O',
  ᴾ: 'P',
  ᴿ: 'R',
  ᵀ: 'T',
  ᵁ: 'U',
  ⱽ: 'V',
  ᵂ: 'W',
  ᶠ: 'F',
  ᵏ: 'K',
  ᵛ: 'V',
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9'
}
const SMALL_RUN = /[ᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂᶠᵏᵛ⁰¹²³⁴⁵⁶⁷⁸⁹]+/g

/**
 * The countries a panel tags its channels with, by the code it writes and the one kept: a panel writes
 * "UK:" or "GB:", "US" or "USA". Turkish is no country here: a listing names a Turkish channel without one.
 */
const COUNTRY_CODES: Record<string, string> = {
  tr: 'tr',
  tur: 'tr',
  uk: 'uk',
  gb: 'uk',
  en: 'uk',
  us: 'us',
  usa: 'us',
  de: 'de',
  ger: 'de',
  deu: 'de',
  fr: 'fr',
  fra: 'fr',
  it: 'it',
  ita: 'it',
  es: 'es',
  esp: 'es',
  spa: 'es',
  pt: 'pt',
  nl: 'nl',
  be: 'be',
  ch: 'ch',
  at: 'at',
  pl: 'pl',
  ro: 'ro',
  gr: 'gr',
  bg: 'bg',
  al: 'al',
  az: 'az',
  aze: 'az',
  ar: 'ar',
  ae: 'ar',
  ksa: 'ar',
  mena: 'ar',
  ca: 'ca',
  mx: 'mx',
  br: 'br',
  au: 'au',
  ie: 'ie',
  se: 'se',
  dk: 'dk',
  no: 'no',
  ru: 'ru',
  ua: 'ua',
  cz: 'cz',
  hu: 'hu',
  yu: 'yu',
  exyu: 'yu',
  il: 'il',
  in: 'in',
  za: 'za'
}
const countryOf = (code: unknown): string | null =>
  typeof code === 'string' ? (COUNTRY_CODES[code.toLowerCase().replace(/[^a-z]/g, '')] ?? null) : null

/** A country tag at the start ("UK:", "DE|", "[UK]", "(US)", "AR ") or in brackets anywhere ("… [UK]"). */
const LEADING_TAG = /^\s*[[(|]?\s*([A-Za-z]{2,4}(?:-[A-Za-z]{2})?)\s*(?:[\]):|.]\s*|\s+(?=\S))/
const BRACKET_TAG = /[[(]\s*([A-Za-z]{2,4})\s*[\])]/

/** The country a channel's name is tagged with, as kept (null for Turkish or none). */
export function channelCountry(name: string): string | null {
  const plain = name.replace(SMALL_RUN, (run) => ` ${[...run].map((c) => SMALL_LETTERS[c] ?? '').join('')} `)
  const lead = LEADING_TAG.exec(plain)
  // A bare code before a space counts only when written in capitals ("AR beIN"), not "A Spor" or "Now TV".
  const leading =
    lead && (/[:|.\])]/.test(lead[0]) || lead[1] === lead[1]?.toUpperCase()) ? countryOf(lead[1]) : null
  const code = leading ?? countryOf(BRACKET_TAG.exec(plain)?.[1])
  return code === 'tr' ? null : code
}

/**
 * A channel's name reduced to what tells it apart, so a broadcaster's and a panel's spelling meet: "TR:
 * beIN SPORTS 1 ᴴᴰ", "BEIN SPORT 1 FHD", "BEIN SPORTS 1HD" and "beIN SPORTS 1" are all "beinspor"; "TV 8.5"
 * and "TV8,5" both "tv85"; "STAR TV" and "STAR" one; "S SPORT+" is "S Sport Plus", not S Sport. A first
 * channel's 1 goes, as panels call beIN SPORTS 1 "beIN SPORTS" too; with [exact] it stays, for a schedule
 * that lists both ("Tivibu Spor" and "Tivibu Spor 1" are two channels, officialGuide). Another country's
 * channel keeps its country in front ("UK: Sky Sports Main Event" is "uk:skyspormainevent", "ᵁᴷ Sky Sports
 * Main Event HD" too), so a Turkish listing never lands on the Arabic beIN; [country] says it for a name that
 * has lost its tag (the catalogue keeps "AR: beIN SPORTS 1" as "beIN SPORTS 1" with its country beside it).
 */
export function channelKey(name: string, country?: string | null, exact = false): string {
  let text = name.replace(SMALL_RUN, (run) => ` ${[...run].map((c) => SMALL_LETTERS[c] ?? '').join('')} `)
  const tagged = channelCountry(text)
  const lead = LEADING_TAG.exec(text)
  if (lead && countryOf(lead[1]) && (/[:|.\])]/.test(lead[0]) || lead[1] === lead[1]?.toUpperCase()))
    text = text.slice(lead[0].length)
  text = text.replace(BRACKET_TAG, (whole, code: string) => (countryOf(code) ? ' ' : whole))
  const own = tagged ?? (countryOf(country) === 'tr' ? null : countryOf(country))
  const folded = foldName(text.replace(/\([^)]*\)/g, ' ').replace(/\+/g, ' plus '))
    // A quality word written onto the number: "1HD", "2FHD".
    .replace(/(\d)(hd|fhd|uhd|sd|4k)(?![\p{L}\p{N}])/gu, '$1 $2')
  const spelled = folded
    .split(' ')
    .filter((word) => word && !NOT_THE_CHANNEL.has(word))
    .join('')
    .replace(/sports?/g, 'spor')
  // "STAR TV" is "STAR", "BJK TV" "BJK"; not "ATV".
  const key = (exact ? spelled : spelled.replace(/spor1$/, 'spor')).replace(/^(.{2,})tv$/, '$1')
  const channel = SAME_CHANNEL.reduce((name, [said, kept]) => name.replace(said, kept), key)
  return own ? `${own}:${channel}` : channel
}

/**
 * Whose channel it is: the channel's name (channelKey) up to its first sport word or its number, so a broadcaster's
 * channels are one ("Kuzey Sports 1", "Kuzey Sports 3" and "Kuzey 2" are all "kuzey"). Another country's keeps its
 * country in front, and a short name its number ("TV 85").
 */
export function broadcasterOf(name: string, country?: string | null): string {
  const key = channelKey(name, country)
  const channel = key.slice(key.indexOf(':') + 1)
  const own = /^(.+?)spor/.exec(channel)?.[1] ?? /^(\D{3,}?)\d+$/.exec(channel)?.[1] ?? channel
  return key.slice(0, key.length - channel.length) + own
}

type PanelChannel = Pick<Channel, 'id' | 'name' | 'logo' | 'group' | 'epgId' | 'country'>

/**
 * The panel's filler entries ("Bilgi ekranı", "#### SPOR ####"), whose names can read as a channel's; as
 * the renderer's lib/channels.ts leaves them out.
 */
const NOT_A_CHANNEL = /bilgi ekran|info ?screen|^test|^#|^-{2,}|dummy/i

/**
 * Whether a panel channel can carry a listing: any real channel, Turkish or not. Its country keeps it apart
 * from another country's channel of the same name (channelKey).
 */
const mayCarry = (channel: PanelChannel): boolean => !NOT_A_CHANNEL.test(channel.name)

/** The guide id a panel channel's official listing goes under, apart from the panel's own guide ids. */
const OFFICIAL = 'official:'

/**
 * A sport as a word detectSport reads, the description of a listed game's programme: its competition's
 * name would say football of a basketball "Süper Lig", and name countries that are teams too.
 */
const SPORT_SAID: Partial<Record<Sport, string>> = {
  football: 'Futbol',
  basketball: 'Basketbol',
  volleyball: 'Voleybol',
  tennis: 'Tenis',
  handball: 'Hentbol',
  motorsport: 'Formula',
  americanFootball: 'Amerikan Futbolu',
  hockey: 'Hokey',
  baseball: 'Beyzbol'
}

/**
 * A listing that gives both its sides: a listed game, or a replay the Worker vouches for. It is a match as it
 * stands (officialMatches); any other listing is read from its title, like a guide's.
 */
const isSided = (entry: ScheduleEntry): boolean => entry.live === true || (entry.replay === true && Boolean(entry.home && entry.away))

/** A listed game, or a replay listed with both its sides, on the panel channels that carry its channel's name, the sharpest first. */
type ListedGame<C> = { entry: ScheduleEntry; channels: C[] }

export type OfficialGuide<C extends PanelChannel = PanelChannel> = {
  /** The panel channels the listings name, each under a guide id of its own. */
  channels: C[]
  /** Their programmes by that id, the listed games among them: the feed's fixtures are placed on these. */
  programmes: Map<string, EpgEntry[]>
  /** The listed games and the replays listed with both their sides, each once. */
  games: ListedGame<C>[]
  /**
   * The channel keys under which the schedule lists two channels, a name and its numbered first channel
   * ("Tivibu Spor", "Tivibu Spor 1"): neither takes the other's listings, nor is its copy (withChannelCopies).
   */
  apart: Set<string>
}

/**
 * The panel channels the listings name, each once more under a guide id of its own whose programmes are the
 * listings': placed with the panel's own (matchFixtures), they put a fixture on its channel even where the
 * panel's guide is silent, or where the channel has no guide id at all.
 */
export function officialGuide<C extends PanelChannel>(schedule: readonly ScheduleEntry[], channels: readonly C[]): OfficialGuide<C> {
  // The listings by their channel's key, and under it by the exact one (a first channel's 1 kept).
  const byKey = new Map<string, Map<string, ScheduleEntry[]>>()
  for (const entry of schedule) {
    const key = channelKey(entry.channel, entry.country)
    const names = byKey.get(key) ?? new Map<string, ScheduleEntry[]>()
    byKey.set(key, names)
    const exact = channelKey(entry.channel, entry.country, true)
    const list = names.get(exact)
    if (list) list.push(entry)
    else names.set(exact, [entry])
  }
  // Two exact keys under one key: the schedule itself tells a name and its numbered first channel apart.
  const apart = new Set([...byKey].filter(([, names]) => names.size > 1).map(([key]) => key))
  const named: C[] = []
  const programmes = new Map<string, EpgEntry[]>()
  const games = new Map<ScheduleEntry, ListedGame<C>>()
  for (const channel of channels) {
    // Every channel the provider has, Turkish or not, in one list: its country keeps it apart from
    // another country's channel of the same name.
    if (!mayCarry(channel)) continue
    const key = channelKey(channel.name, channel.country)
    // A first channel's 1 goes only where nothing says otherwise: one name in the schedule is this channel's,
    // with the 1 or without ("BEIN SPORTS" takes "beIN SPORTS 1"). Two are two channels the schedule itself
    // tells apart ("Tivibu Spor", "Tivibu Spor 1"), and each takes the listings under its own name only.
    const entries = apart.has(key)
      ? byKey.get(key)?.get(channelKey(channel.name, channel.country, true))
      : byKey.get(key)?.values().next().value
    if (!entries) continue
    const epgId = `${OFFICIAL}${channel.id}`
    const own = { ...channel, epgId }
    named.push(own)
    programmes.set(
      epgId,
      entries.map((entry) => ({
        start: entry.start,
        stop: entry.stop,
        // A replay the Worker found is marked the way a guide writes one, so the title reads as one (fixtures.ts).
        title: entry.replay ? asReplayTitle(entry.title) : entry.title,
        description: (entry.live && entry.sport && SPORT_SAID[entry.sport]) || entry.description,
        ...(entry.sport ? { sport: entry.sport } : {})
      }))
    )
    for (const entry of entries) {
      if (!isSided(entry)) continue
      const game = games.get(entry)
      if (game) game.channels.push(own)
      else games.set(entry, { entry, channels: [own] })
    }
  }
  for (const game of games.values()) game.channels.sort((a, b) => qualityRank(a.name) - qualityRank(b.name))
  return { channels: named, programmes, games: [...games.values()], apart }
}

/**
 * The listings as matches of their own, for the games no fixture feed has or names another way: a listed
 * game exactly as its list gives it, a replay listed with both its sides as that game shown again (the title
 * reader refuses real teams: "Crvena zvezda - Trabzonspor", "SV Werder Bremen - Borussia M'gladbach"), and the
 * channels' other programmes read like a guide's (readGuide). The feed's check (checkGuideMatches) drops the
 * games the feed did place and fills in those it knows; a replay listed with its sides it always keeps.
 */
export function officialMatches<C extends PanelChannel>(official: OfficialGuide<C>, now: number, until: number): GuideMatch[] {
  const listed: GuideMatch[] = []
  const slots = new Set<string>()
  for (const { entry, channels } of official.games) {
    const [channel, ...others] = channels
    for (const other of channels) slots.add(`${other.epgId}|${entry.start}`)
    /* Over: as the guide's, there is nothing left to watch. */
    if (!channel || entry.start < now - MATCH_WINDOW_BACK_MS || entry.start > until || entry.stop <= now) continue
    // A replay is on its channel as the listing says, but never the game on air; its match is not `listed`,
    // which says "the game itself" to markReruns and mergeSameGames.
    const again = !entry.live
    const onAir = !again && entry.start <= now
    listed.push({
      known: entry.sport !== undefined,
      kind: programmeKind(entry.title, entry.description),
      marked: !again,
      listed: true,
      ...(again ? { shownAgain: true, broadcaster: broadcasterOf(channel.name, channel.country) } : {}),
      match: {
        channelId: channel.id,
        channelName: channel.name,
        channelLogo: channel.logo,
        league: entry.description || channel.group,
        sport: entry.sport ?? 'other',
        home: entry.home ?? '',
        away: entry.away ?? '',
        start: entry.start,
        stop: entry.stop,
        live: onAir,
        clock: null,
        tag: again ? 'replay' : onAir ? 'live' : 'scheduled',
        alternatives: others.map((other) => ({ channelId: other.id, channelName: other.name })),
        ...(again ? { description: entry.description || null } : { listed: true })
      }
    })
  }
  // The channels' other programmes, the listed games and replays taken out: those are read above.
  const rest = (epgId: string): EpgEntry[] =>
    (official.programmes.get(epgId) ?? []).filter((programme) => !slots.has(`${epgId}|${programme.start}`))
  const countries = new Map(official.channels.map((channel) => [channel.id, channel.country]))
  const own = readGuide(official.channels, rest, now, until, true).map((found) => ({
    ...found,
    broadcaster: broadcasterOf(found.match.channelName, countries.get(found.match.channelId))
  }))
  return [...listed, ...own]
}

/** Two matches on a channel that share this much time are one broadcast. */
const SAME_SLOT_MS = 30 * 60_000

/**
 * The panel guide's matches without those a listing has on the same channel at the same time: the
 * broadcaster knows its channel better than a panel's guide, which can be days old, and the same game twice
 * under two spellings is one row.
 */
export function besideOfficial(guide: readonly GuideMatch[], official: readonly GuideMatch[]): GuideMatch[] {
  const slots = new Map<string, GuideMatch['match'][]>()
  for (const { match } of official) {
    const names = [match.channelName, ...(match.alternatives ?? []).map((other) => other.channelName)]
    for (const key of new Set(names.map((name) => channelKey(name)))) {
      const list = slots.get(key)
      if (list) list.push(match)
      else slots.set(key, [match])
    }
  }
  return guide.filter(
    ({ match }) =>
      !slots
        .get(channelKey(match.channelName))
        ?.some((other) => Math.min(match.stop, other.stop) - Math.max(match.start, other.start) >= SAME_SLOT_MS)
  )
}
