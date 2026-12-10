import type { Channel, EpgEntry, Match } from '../shared/types'
import type { FeedFixture } from './fixtureFeed'
import { detectSport, parseFixture } from './fixtures'

/**
 * Puts the feed's fixtures on the panel's channels and checks the guide's own
 * matches against them. Ported from the mobile app (packages/core
 * matchFixtures.ts), which is the reference for the rules.
 *
 * The guide is right about what is on which channel and often wrong about what
 * it is: a youth game or a replay marked live, a magazine read as a match. The
 * feed is right about which matches exist and when. So a fixture's channel is
 * the one whose guide has a programme naming it around kick-off, whatever the
 * channel is called, and a guide match whose team plays at another time that
 * day in the feed is a replay, whatever its title says.
 */

/** How far a programme's start may be from kick-off: channels open their slot with a build-up. */
const KICKOFF_SLACK_MS = 45 * 60_000
/** How far apart the same team's two games must be for the guide's to be a replay of the feed's. */
const REPLAY_GAP_MS = 3 * 3600_000
/** A fixture's slot when the guide's is shorter: a football match with its break. */
const DEFAULT_LENGTH_MS = 115 * 60_000
/** Programmes are found by the quarter hour they start in, so a fixture looks only at those near kick-off. */
const BUCKET_MS = 15 * 60_000
/** A programme that names one side only ranks after every one that names both. */
const ONE_SIDE_RANK = 20

/**
 * Words too common in club names to tell teams apart ("FC", "City", "United").
 * Without them "Manchester City" is "manchester", which with the other side's
 * name still finds the one programme.
 */
const GENERIC = new Set([
  'fc', 'cf', 'sc', 'sk', 'ac', 'as', 'afc', 'cd', 'ud', 'sv', 'fk', 'bk', 'if', 'vfl', 'vfb', 'tsg', 'rb',
  'club', 'de', 'del', 'la', 'le', 'the', 'and', 'city', 'united', 'utd', 'real', 'calcio', 'spor', 'sport',
  'football', 'futbol', 'kulubu', 'women', 'men'
])

/** Places Turkish guides name in Turkish, as the feed names them in English. */
const EXONYMS: Record<string, string[]> = {
  munich: ['munih'],
  cologne: ['koln'],
  lisbon: ['lizbon'],
  moscow: ['moskova'],
  turkey: ['turkiye'],
  germany: ['almanya'],
  spain: ['ispanya'],
  england: ['ingiltere'],
  france: ['fransa'],
  italy: ['italya'],
  netherlands: ['hollanda'],
  portugal: ['portekiz'],
  belgium: ['belcika'],
  croatia: ['hirvatistan'],
  austria: ['avusturya'],
  switzerland: ['isvicre'],
  greece: ['yunanistan'],
  internazionale: ['inter'],
  kobenhavn: ['kopenhag'],
  copenhagen: ['kopenhag'],
  belgrade: ['belgrad'],
  star: ['kizilyildiz'],
  zvezda: ['kizilyildiz'],
  prague: ['prag'],
  warsaw: ['varsova'],
  bucharest: ['bukres'],
  athens: ['atina'],
  kyiv: ['kiev'],
  seville: ['sevilla'],
  marseille: ['marsilya'],
  brugge: ['bruj'],
  bruges: ['brugge', 'bruj'],
  zurich: ['zurih'],
  geneva: ['cenevre']
}

/**
 * Words that stand for a team when both sides are named but not alone: they
 * start many clubs' names ("Red Star", "Red Bull Salzburg", "Inter" and
 * "Inter d'Escaldes" on the same evening).
 */
const WEAK = new Set([
  'red', 'star', 'bull', 'young', 'boys', 'saint', 'union', 'sporting', 'athletic', 'atletico', 'olympic',
  'olympique', 'dynamo', 'dinamo', 'racing', 'stade', 'borussia', 'inter', 'nacional', 'national', 'deportivo',
  'rapid', 'universitatea', 'university', 'new', 'san', 'santa', 'west', 'villa'
])

/** Lower case without accents, Turkish dotless i folded by hand, and only letters and digits left. */
export function foldName(value: string): string {
  return value
    .replace(/I/g, 'ı')
    .replace(/İ/g, 'i')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** The words that pick a team out of a title: its names' distinctive words and their Turkish forms. */
export function teamWords(names: readonly string[]): Set<string> {
  const words = new Set<string>()
  for (const name of names) {
    for (const word of foldName(name).split(' ')) {
      if (word.length < 3 || GENERIC.has(word)) continue
      words.add(word)
      for (const alias of EXONYMS[word] ?? []) words.add(alias)
    }
  }
  return words
}

const mentions = (title: Set<string>, team: Set<string>): boolean => [...team].some((word) => title.has(word))
/** A team named on its own: by a word that is its alone, not one it shares with other clubs. */
const mentionsAlone = (title: Set<string>, team: Set<string>): boolean =>
  [...team].some((word) => !WEAK.has(word) && title.has(word))
const wordsOf = (text: string): Set<string> => new Set(foldName(text).split(' '))

/** The minute the feed gives while a game is on ("67'", "45'+2'"); null at half-time or when it names none. */
export function feedMinute(clock: string | null): number | null {
  const found = clock ? /^(\d{1,3})'/.exec(clock.trim()) : null
  return found ? Number(found[1]) : null
}

/** Sharper pictures first among the channels that show the same match. */
const qualityRank = (name: string): number =>
  /4k|uhd/i.test(name) ? 0 : /fhd/i.test(name) ? 1 : /hd|ᴴᴰ/i.test(name) ? 2 : 3

/** A programme's title words and those of its title and description, read once however many fixtures ask. */
type ProgrammeWords = { title: Set<string>; all: Set<string> }

/**
 * How a programme at the fixture's hour names it: both sides in its title, or
 * one side alone in its title or description, as guides write the other in
 * Turkish ("Kopenhag") or leave it out ("UEFA Konferans Ligi: Trabzonspor").
 * Null when it does not, or names another sport.
 */
function programmeNames(
  programme: EpgEntry,
  words: ProgrammeWords,
  fixture: FeedFixture,
  home: Set<string>,
  away: Set<string>
): 'both' | 'one' | null {
  if (mentions(words.title, home) && mentions(words.title, away)) return 'both'
  if (!mentionsAlone(words.all, home) && !mentionsAlone(words.all, away)) return null
  const sport = detectSport(programme.title, programme.description)
  /* One side alone counts only in a programme that reads as a match ("A - B",
     or a competition named): "Sabah" is a club in Malaysia and the morning
     news in Turkey. */
  if (!sport && !parseFixture(programme.title)) return null
  /* "Fenerbahçe" at the hour of its football game may be its basketball one on another channel. */
  return sport && sport !== fixture.sport && sport !== 'football' ? null : 'one'
}

type Showing = { channel: Channel; programme: EpgEntry; rank: number }

/**
 * The feed's fixtures on the channels whose guide shows them, on any channel
 * with a guide: a big match is as often on a general channel as on a sport
 * one. A fixture no guide names is left out, as there is nothing to play.
 */
export function matchFixtures(
  fixtures: readonly FeedFixture[],
  channels: readonly Channel[],
  programmesOf: (epgId: string) => readonly EpgEntry[]
): Match[] {
  const byBucket = new Map<number, { channel: Channel; programme: EpgEntry }[]>()
  for (const channel of channels) {
    if (!channel.epgId) continue
    for (const programme of programmesOf(channel.epgId)) {
      const bucket = Math.floor(programme.start / BUCKET_MS)
      const list = byBucket.get(bucket)
      if (list) list.push({ channel, programme })
      else byBucket.set(bucket, [{ channel, programme }])
    }
  }
  const wordsCache = new Map<EpgEntry, ProgrammeWords>()
  const programmeWords = (programme: EpgEntry): ProgrammeWords => {
    let words = wordsCache.get(programme)
    if (!words) {
      words = { title: wordsOf(programme.title), all: wordsOf(`${programme.title} ${programme.description}`) }
      wordsCache.set(programme, words)
    }
    return words
  }

  const matches: Match[] = []
  for (const fixture of fixtures) {
    if (fixture.state === 'post') continue
    const home = teamWords(fixture.home)
    const away = teamWords(fixture.away)
    if (!home.size || !away.size) continue

    /* One showing a channel: its earliest programme at kick-off that names the match. */
    const byChannel = new Map<number, Showing>()
    const first = Math.floor((fixture.start - KICKOFF_SLACK_MS) / BUCKET_MS)
    const last = Math.floor((fixture.start + KICKOFF_SLACK_MS) / BUCKET_MS)
    for (let bucket = first; bucket <= last; bucket++) {
      for (const { channel, programme } of byBucket.get(bucket) ?? []) {
        if (Math.abs(programme.start - fixture.start) > KICKOFF_SLACK_MS) continue
        const known = byChannel.get(channel.id)
        if (known && known.programme.start <= programme.start) continue
        const named = programmeNames(programme, programmeWords(programme), fixture, home, away)
        if (named === null) continue
        const parsed = parseFixture(programme.title)
        /* A replay or highlights slot of the same game at the same hour is not the broadcast to open. */
        const notLive = parsed?.tag === 'replay' || parsed?.tag === 'highlights'
        const rank = (named === 'both' ? 0 : ONE_SIDE_RANK) + (notLive ? 10 : 0) + qualityRank(channel.name)
        byChannel.set(channel.id, { channel, programme, rank })
      }
    }
    const best = [...byChannel.values()].sort((a, b) => a.rank - b.rank)[0]
    if (!best) continue

    const live = fixture.state === 'in'
    matches.push({
      channelId: best.channel.id,
      channelName: best.channel.name,
      channelLogo: best.channel.logo,
      league: parseFixture(best.programme.title)?.league ?? fixture.league ?? best.channel.group,
      sport: fixture.sport,
      home: fixture.home[0] ?? '',
      away: fixture.away[0] ?? '',
      start: fixture.start,
      stop: Math.max(best.programme.stop, fixture.start + DEFAULT_LENGTH_MS),
      live,
      minute: live ? feedMinute(fixture.clock) : null,
      tag: live ? 'live' : 'scheduled',
      score: fixture.score,
      homeLogo: fixture.homeLogo,
      awayLogo: fixture.awayLogo,
      verified: true
    })
  }
  return matches
}

/**
 * The guide's matches checked against the feed. One the feed also has is
 * dropped when the feed's copy was placed on a channel, and otherwise takes
 * the feed's sport, score and logos; one whose team plays at another time that
 * day in the feed is a replay. A guide entry of no known sport that the feed
 * does not know is left out once the football feed answered: the big leagues'
 * real matches are in it, and what is left is a programme whose title only
 * looks like one ("Vicky Chakalaka - From Stage to Track").
 *
 * `known` says whether the guide named the entry's sport; "other" from the
 * guide (darts, snooker) is a sport named, unlike "other" for nothing found.
 */
export function checkGuideMatches(
  guideMatches: readonly { match: Match; known: boolean }[],
  fixtures: readonly FeedFixture[],
  feedMatches: readonly Match[]
): Match[] {
  const teams = fixtures.map((fixture) => ({ fixture, home: teamWords(fixture.home), away: teamWords(fixture.away) }))
  const footballRead = fixtures.some((fixture) => fixture.sport === 'football')
  type Team = (typeof teams)[number]
  const names = (words: Set<string>, team: Team): boolean =>
    [...words].some((word) => team.home.has(word) || team.away.has(word))
  /* The same game: one side named by a word that is its alone. */
  const alone = (words: Set<string>, team: Team): boolean =>
    [...words].some((word) => !WEAK.has(word) && (team.home.has(word) || team.away.has(word)))

  const kept: Match[] = []
  for (const { match, known } of guideMatches) {
    /* Only the feed's own sport is checked: Fenerbahçe's basketball game is no
       replay of its football one. A match of no known sport is checked against
       them all, and takes the sport of the one it is. */
    const sameSport = known ? teams.filter((team) => team.fixture.sport === match.sport) : teams
    const home = teamWords([match.home])
    const away = teamWords([match.away])
    const sameGame = sameSport.find(
      (team) =>
        Math.abs(team.fixture.start - match.start) <= KICKOFF_SLACK_MS &&
        ((names(home, team) && names(away, team)) || alone(home, team) || alone(away, team))
    )
    if (sameGame) {
      const { fixture } = sameGame
      const placed = feedMatches.some((feed) => feed.start === fixture.start && feed.home === fixture.home[0])
      if (placed) continue
      const live = fixture.state === 'in'
      kept.push({
        ...match,
        sport: fixture.sport,
        live,
        minute: live ? feedMinute(fixture.clock) : null,
        tag: live ? 'live' : match.tag === 'live' ? 'scheduled' : match.tag,
        score: fixture.score,
        homeLogo: fixture.homeLogo,
        awayLogo: fixture.awayLogo,
        verified: true
      })
      continue
    }
    if (!known && footballRead) continue
    const playsElsewhere = sameSport.some(
      (team) => Math.abs(team.fixture.start - match.start) > REPLAY_GAP_MS && names(new Set([...home, ...away]), team)
    )
    kept.push(playsElsewhere ? { ...match, live: false, minute: null, tag: 'replay' } : match)
  }
  return kept
}
