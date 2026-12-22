import type { Match } from '../shared/types'
import { foldName, teamIdentity } from './teamNames'

/*
 * The Sport page's day, the part the main process works out (port of elembi-mobile packages/core
 * sportDay.ts markReruns; the page's own views live in renderer lib/sportBoard.ts).
 */

/** A game shown again, or its highlights. */
export const matchReplay = (match: Match): boolean => match.tag === 'replay' || match.tag === 'highlights'

/** How long after another showing of the same game began a showing of it is the game again. */
const RERUN_AFTER_MS = 90 * 60_000
/** Past this, a showing is the game again even when the earlier slot ran on past the final whistle. */
const RERUN_LONG_AFTER_MS = 3 * 3600_000
/** A showing may begin this much before the earlier one ends and still follow it. */
const RERUN_OVERLAP_MS = 15 * 60_000

const pairOf = (match: Match): string | null => {
  const home = teamIdentity(match.home)
  const away = teamIdentity(match.away)
  return home && away ? [home, away].sort().join('|') : null
}

/**
 * The day's matches with the guide's unmarked re-runs as replays (the twin of the sports Worker's markReplays
 * for what only the provider's guide lists): a showing of two sides that another channel (or the same) began
 * showing an hour and a half before, and had finished by then or three hours before, is the game again. A
 * game the feed placed at its kick-off (verified) or a list of the games to be played names (listed) is the
 * game itself. Each replay says when the game aired where an earlier showing tells: the game's own, or a replay that
 * knows it.
 */
export function markReruns(matches: readonly Match[]): Match[] {
  const byPair = new Map<string, Match[]>()
  for (const match of matches) {
    const pair = pairOf(match)
    if (!pair) continue
    const list = byPair.get(pair)
    if (list) list.push(match)
    else byPair.set(pair, [match])
  }
  return matches.map((match) => {
    const pair = pairOf(match)
    const others = pair ? (byPair.get(pair) ?? []) : []
    const earlier = others.filter((other) => {
      const since = match.start - other.start
      return (
        other !== match &&
        since >= RERUN_AFTER_MS &&
        (since >= RERUN_LONG_AFTER_MS || other.stop <= match.start + RERUN_OVERLAP_MS)
      )
    })
    if (!earlier.length) return match
    // An earlier showing that is itself a replay and does not know when the game aired says nothing of it either.
    const first = earlier
      .filter((other) => other.airedAt !== undefined || !matchReplay(other))
      .sort((a, b) => a.start - b.start)[0]
    const aired = match.airedAt === undefined && first ? { airedAt: first.airedAt ?? first.start } : {}
    if (matchReplay(match)) return { ...match, ...aired }
    if (match.verified || match.listed) return match
    return { ...match, live: false, clock: null, tag: 'replay', ...aired }
  })
}

/*
 * One card per game (desktop 2026-12-20, P2 match cards): the same game read from several channels' guides, from a
 * broadcaster's list and from the feed came out as one entry per source, so a game on beIN SPORTS 1 and on Sport TV 4
 * was listed twice. The entries of one game become one, on all of their channels.
 */

/** Kick-offs this near with the same two sides are one game (eventChannels.ts SAME_GAME_MS). */
const SAME_GAME_MS = 20 * 60_000

/** Sports that say nothing against another: a guide entry of no sport it names is "other". */
const sportsAgree = (a: Match, b: Match): boolean => a.sport === b.sport || a.sport === 'other' || b.sport === 'other'

/** Which entry of a game speaks for it: the feed's (its kick-off, names, score), then a list's, then the earliest slot. */
const leadRank = (match: Match): number => (match.verified ? 0 : match.listed ? 1 : 2)

type Channelled = { channelId: number; channelName: string }

/** The entries of one game as one: the lead's sides and kick-off, every channel of every entry, the first of each detail any of them has. */
function mergeGame(entries: readonly Match[]): Match {
  const ordered = [...entries].sort((a, b) => leadRank(a) - leadRank(b) || a.start - b.start)
  const [lead, ...rest] = ordered
  if (!lead || !rest.length) return entries[0] as Match
  const seen = new Set<number>()
  const channels: Channelled[] = []
  for (const entry of ordered)
    for (const channel of [{ channelId: entry.channelId, channelName: entry.channelName }, ...(entry.alternatives ?? [])]) {
      if (seen.has(channel.channelId)) continue
      seen.add(channel.channelId)
      channels.push({ channelId: channel.channelId, channelName: channel.channelName })
    }
  const first = <T>(read: (match: Match) => T | null | undefined): T | undefined =>
    ordered.map(read).find((value) => value !== null && value !== undefined && value !== '') ?? undefined
  const merged: Match = {
    ...lead,
    league: first((match) => match.league) ?? '',
    sport: first((match) => (match.sport === 'other' ? null : match.sport)) ?? 'other',
    stop: Math.max(...ordered.map((match) => match.stop)),
    score: first((match) => match.score) ?? null,
    homeLogo: first((match) => match.homeLogo) ?? null,
    awayLogo: first((match) => match.awayLogo) ?? null,
    description: first((match) => match.description) ?? null,
    alternatives: channels.slice(1)
  }
  const country = first((match) => match.leagueCountry)
  if (country) merged.leagueCountry = country
  const aired = first((match) => match.airedAt)
  if (aired !== undefined) merged.airedAt = aired
  if (ordered.some((match) => match.listed)) merged.listed = true
  return merged
}

/**
 * The day's matches with each game once: entries of the same two sides (either way round, by teamIdentity) whose
 * kick-offs are at most 20 minutes apart, both the game or both a replay, and of a sport that agrees, are one game on
 * all their channels. The feed's entry leads (its kick-off, names, score and clock), then a list's, then the earliest
 * slot; the first league, sport, logos and description any entry names are kept. Order: where each game first came.
 * beIN SPORTS first is preferBroadcasts' to do after this.
 */
export function mergeSameGames(matches: readonly Match[]): Match[] {
  const games: Match[][] = []
  const byPair = new Map<string, Match[][]>()
  for (const match of matches) {
    const pair = pairOf(match)
    const candidates = pair ? (byPair.get(pair) ?? []) : []
    const game = candidates.find((entries) =>
      entries.some(
        (other) =>
          Math.abs(other.start - match.start) <= SAME_GAME_MS && matchReplay(other) === matchReplay(match) && sportsAgree(other, match)
      )
    )
    if (game) {
      game.push(match)
      continue
    }
    const entries = [match]
    games.push(entries)
    if (pair) byPair.set(pair, [...candidates, entries])
  }
  return games.map((entries) => (entries.length > 1 ? mergeGame(entries) : (entries[0] as Match)))
}

/*
 * The competition a card names (desktop 2026-12-20): the feed's competition (the page adds its country), else what a
 * guide's title says ("SUPER LIG (26-27) 3. HAFTA", "UEFA Avrupa Ligi: …"); never the provider's category or channel
 * name the guide readings fall back to ("ARABIC", "Sport Germany", "YUGOSLAVIA", "TR | SPORTS"), and never a label that
 * only names a country, a sport, a broadcaster or how a channel is sent. With none, the page names the sport.
 */

/**
 * Words a competition is never made of alone (folded as foldName folds): sport and broadcast words, how a channel is
 * sent, broadcasters, and countries, regions and languages as provider categories name them.
 */
const NOT_A_COMPETITION = new Set(
  [
    // sport and broadcast words
    'sport sports spor sporu sporlari sportif sportive sporten deportes esporte esportes futbol football soccer fussball fusball calcio basketball basketbol basket voleybol volleyball tenis tennis hentbol handball hockey hokey motorsport motorsports',
    'live canli direct directo vivo diretta tv channel channels kanal kanallar kanallari kanali event events ppv vip yayin yayini naklen mac maci maclar karsilasma karsilasmasi stream streams',
    'hd fhd uhd sd 4k 8k hevc h265 full raw backup yedek plus max extra premium multi only 24 7 the and of',
    // broadcasters
    'bein ssport tivibu tabii trt sky dazn espn eurosport arena supersport setanta polsat canal movistar viaplay nova digi digiturk smart exxen tod',
    // countries, regions and languages
    'tr de uk gb fr es it pt nl be ar yu ex exyu al gr ro bg pl ru ua se dk no fi at ch us usa ca az ir il cy in pk ku mx br hr rs ba mk si hu cz sk',
    'turkey turkiye turkish turk turkce germany deutschland german deutsch almanya england english ingiltere britain british scotland wales ireland irish',
    'france french fransa spain spanish espana ispanya italy italia italian italya portugal portuguese portekiz netherlands holland dutch hollanda belgium belcika',
    'arabic arab arabia saudi qatar uae emirates mena yugoslavia yugoslav balkan balkans serbia croatia bosnia albania albanian greece greek romania bulgaria',
    'poland polish russia russian ukraine sweden swedish nordic scandinavia denmark norway finland austria swiss switzerland america american canada latino latin',
    'africa asia india pakistan kurdish kurdistan azerbaijan iran persian israel cyprus kibris international world europe global other others misc diger'
  ]
    .join(' ')
    .split(' ')
)

/** A guide's or a list's league as a competition's name, or null when it is none: empty, a provider's name, or only words of no competition. */
function competitionName(league: string | null | undefined, providerNames: ReadonlySet<string>): string | null {
  const name = league?.replace(/\s+/g, ' ').trim()
  if (!name) return null
  const folded = foldName(name)
  if (!folded || providerNames.has(folded)) return null
  const words = folded.split(' ')
  // Single letters and bare numbers name nothing alone ("A Spor", "beIN SPORTS 1"), "Serie A" and "Ligue 1" stay.
  return words.every((word) => NOT_A_COMPETITION.has(word) || word.length === 1 || /^\d+$/.test(word)) ? null : name
}

/** What a category or a channel is called, as the guide readings would have copied it into a match's league. */
function providerForms(names: readonly string[]): string[] {
  return names.flatMap((name) => {
    const plain = name.replace(/^\s*\[[^\]]*\]\s*/, '').replace(/^\s*[A-Za-z]{2,4}\s*[|:]\s*/, '')
    return [foldName(name), foldName(plain)].filter(Boolean)
  })
}

type NamedChannel = { id: number; name: string; group: string }
type FeedGame = { start: number; home: readonly string[]; league: string | null }

/**
 * Each match's league as the competition to show (see above): the feed's competition for a game the feed placed (or a
 * replay of one, found by when the game aired), else the guide's or list's when it is a competition and not the category or name of a channel the match is on,
 * else '' (the page shows the sport).
 */
export function withCompetitions(matches: readonly Match[], channels: readonly NamedChannel[], fixtures: readonly FeedGame[] = []): Match[] {
  const byId = new Map(channels.map((channel) => [channel.id, channel]))
  const feedLeague = new Map(fixtures.map((fixture) => [`${fixture.start}|${fixture.home[0] ?? ''}`, fixture.league]))
  const none = new Set<string>()
  return matches.map((match) => {
    // A replay of a game the feed knows carries the game's kick-off as airedAt (checkGuideMatches, markReruns).
    const game = match.verified ? match.start : matchReplay(match) ? match.airedAt : undefined
    const fromFeed = game !== undefined ? competitionName(feedLeague.get(`${game}|${match.home}`), none) : null
    const own = [match.channelId, ...(match.alternatives ?? []).map((other) => other.channelId)]
      .map((id) => byId.get(id))
      .filter((channel): channel is NamedChannel => channel !== undefined)
    const league = fromFeed ?? competitionName(match.league, new Set(providerForms(own.flatMap((channel) => [channel.group, channel.name])))) ?? ''
    return league === match.league ? match : { ...match, league }
  })
}
