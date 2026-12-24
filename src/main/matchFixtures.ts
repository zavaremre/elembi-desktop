import type { Channel, EpgEntry, Match, Sport } from '../shared/types'
import { isUefaClubCup } from './competitions'
import { feedClock, type FeedFixture, turkishDay } from './fixtureFeed'
import { detectSport, parseFixture } from './fixtures'
import { type NearIndex, nearIndex, pairedWords, withAliases, withNearWords } from './teamAliases'
import {
  fixtureKind,
  isAlone,
  isWeak,
  programmeKind,
  sameKind,
  sharedWords,
  teamIdentity,
  teamWords,
  type TeamKind
} from './teamNames'
import { footballDays, isClubName, isUncoveredFootball, looksLikeShow } from './unmarkedBroadcast'

type Programme = EpgEntry
type ParsedFixture = NonNullable<ReturnType<typeof parseFixture>>

/**
 * Puts the feed's fixtures on the panel's channels and checks the guide's own matches against them.
 *
 * The guide is right about what is on which channel and often wrong about what it is: a youth game or a
 * replay marked live, a magazine read as a match. The feed is right about which matches exist and when.
 * So a fixture's channel is the one whose guide has a programme with both teams' names around kick-off,
 * however the channel itself is named ("beIN SPORTS 2 ᴴᴰ" or "TR: BEIN 2 FHD"); and a guide match whose
 * team plays at another time in the feed is a replay, whatever its title says. What is live is worked out
 * from kick-off and the clock rather than read from the feed, whose state runs up to an hour behind; its minute
 * is only ever the feed's (feedClock).
 *
 * A club is many teams (teamNames.ts), so a name is not enough: a programme is a fixture's only when the
 * sport and the kind of side it says agree with it, and a programme is one fixture's, the one it names best.
 *
 * Ported from the mobile app (packages/core matchFixtures.ts), which is the reference for the rules.
 */

/** How far a programme's start may be from kick-off: channels open their slot with a build-up. */
const KICKOFF_SLACK_MS = 45 * 60_000
/**
 * How long before kick-off a slot may open and still be the match's own, when it names both sides and runs
 * on for an hour of the game: some channels file the build-up and the match as one programme.
 */
const EARLY_SLOT_MS = 2 * 3600_000
const EARLY_SLOT_COVERS_MS = 3600_000
/**
 * How near a team's other game must be for a programme of it to be a replay: no team plays twice in a day,
 * and a football team not on two days running (Saturday afternoon's is not the side that plays on Sunday).
 */
const SAME_DAY_MS = 20 * 3600_000
const FOOTBALL_REST_MS = 36 * 3600_000
const restOf = (sport: Sport): number => (sport === 'football' ? FOOTBALL_REST_MS : SAME_DAY_MS)
/** API-Sports' lists are every game of the day in their sport; ESPN's are the leagues it carries. */
const COMPLETE_FEED = 'apisports:'
/**
 * How long a game runs from kick-off to the final whistle at most, breaks and stoppages included: a
 * fixture's slot when the guide gives a shorter one, and the time after which the feed's "being played" is
 * out of date.
 */
const USUAL_MINUTES: Partial<Record<Sport, number>> = {
  football: 125,
  basketball: 150,
  volleyball: 165,
  tennis: 180,
  handball: 105,
  motorsport: 120,
  americanFootball: 210,
  hockey: 170,
  baseball: 210
}
/* The guide's own "combat" and "other" never come from the feed; a football match's length stands for them. */
const usualLength = (sport: Sport): number => (USUAL_MINUTES[sport] ?? USUAL_MINUTES.football ?? 125) * 60_000
/** How much longer a game the feed last saw in extra time, overtime or penalties may run. */
const OVERTIME_MS = 50 * 60_000
/** The periods past a game's usual end, as API-Sports writes them in the clock (football's is its minute). */
const OVERTIME = /(?<![\p{L}\p{N}])(?:ot|et|bt|pt|ap|p)(?![\p{L}\p{N}])/iu
const LAST_USUAL_MINUTE = 90

function inOvertime(fixture: FeedFixture): boolean {
  if (fixture.state !== 'in' || !fixture.clock) return false
  if (fixture.sport !== 'football') return OVERTIME.test(fixture.clock)
  const minute = /^(\d{1,3})'/.exec(fixture.clock)
  return minute !== null && Number(minute[1]) > LAST_USUAL_MINUTE
}

/**
 * Whether the feed's game is over, by its own word or by the clock. The Worker reads football every half
 * hour and the other sports every hour, so the feed can still call a game played long after the whistle (and
 * never updates yesterday's): once both its usual length and its channel's slot have run out, it is over,
 * unless the feed last saw it in extra time, which a slot planned for ninety minutes does not cover.
 */
const fixtureOver = (fixture: FeedFixture, slotStop: number, now: number): boolean =>
  fixture.state === 'post' ||
  now >= Math.max(slotStop, fixture.start + usualLength(fixture.sport) + (inOvertime(fixture) ? OVERTIME_MS : 0))

/**
 * Whether the feed's game is on now: kicked off and not over. Not the feed's own state, which runs up to an
 * hour behind: a game it last saw before kick-off is on from its kick-off all the same.
 */
const fixtureOn = (fixture: FeedFixture, slotStop: number, now: number): boolean =>
  now >= fixture.start && !fixtureOver(fixture, slotStop, now)

/** A slot that ends this soon after kick-off is the build-up to the game, not its broadcast. */
const INTO_GAME_MS = 30 * 60_000

/** Whether a programme running from [start] to [stop] is the broadcast of a game that kicks off at [kickoff]. */
const atKickoff = (start: number, stop: number, kickoff: number): boolean =>
  (Math.abs(start - kickoff) <= KICKOFF_SLACK_MS && stop >= kickoff + INTO_GAME_MS) ||
  (start < kickoff && kickoff - start <= EARLY_SLOT_MS && stop >= kickoff + EARLY_SLOT_COVERS_MS)

type Side = ReadonlySet<string>
/** A fixture with its sides' words and their kind, read once. */
type Team = { fixture: FeedFixture; home: Side; away: Side; kind: TeamKind }

/**
 * The feed read for placing: each fixture's sides, the words several teams share, the words that name a
 * team the feed knows (every one that is not many clubs'), and the teams by each word and by each name.
 */
type Feed = {
  teams: Team[]
  shared: Set<string>
  known: Set<string>
  byWord: Map<string, Team[]>
  byName: Map<string, Team[]>
  /** The feed's words by their first letters, for a guide's spelling one letter off. */
  near: NearIndex
  /** Every word of the feed's sides. */
  words: Set<string>
  /** The feed word each guide word is a near spelling of, as found. */
  seen: Map<string, string | null>
  /** Each guide text's words (guideWords), as read for an earlier answer with the same words. */
  texts: Map<string, TextReading>
}

/** A guide text's words, and those of their forms that name a side in the feed. */
type TextReading = { all: Set<string>; forms: string[]; reading?: Reading }

const file = <K, V>(map: Map<K, V[]>, key: K, value: V): void => {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}

/** A side's words by its names, kept between feed answers: the same few thousand teams come every time. */
let sides = new Map<string, Side>()
let sidesBefore = new Map<string, Side>()
function sideOf(names: readonly string[]): Side {
  const key = names.join('\n')
  let side = sides.get(key)
  if (!side) {
    side = sidesBefore.get(key) ?? withAliases(teamWords(names), names)
    sides.set(key, side)
  }
  return side
}

let kinds = new Map<string, TeamKind>()
let kindsBefore = new Map<string, TeamKind>()
function kindOf(fixture: FeedFixture): TeamKind {
  const names = [...fixture.home, ...fixture.away]
  const key = names.join('\n')
  let kind = kinds.get(key)
  if (!kind) {
    kind = kindsBefore.get(key) ?? fixtureKind(names)
    kinds.set(key, kind)
  }
  return kind
}

function readFeed(fixtures: readonly FeedFixture[]): Feed {
  // Only the sides of this answer are kept for the next, so the store follows the feed.
  sidesBefore = sides
  sides = new Map()
  kindsBefore = kinds
  kinds = new Map()
  const teams = fixtures.map((fixture) => ({
    fixture,
    home: sideOf(fixture.home),
    away: sideOf(fixture.away),
    kind: kindOf(fixture)
  }))
  const known = new Set<string>()
  const byWord = new Map<string, Team[]>()
  const byName = new Map<string, Team[]>()
  for (const team of teams) {
    for (const word of new Set([...team.home, ...team.away])) {
      file(byWord, word, team)
      if (!isWeak(word)) known.add(word)
    }
    for (const name of new Set([...team.fixture.home, ...team.fixture.away].map(teamIdentity))) file(byName, name, team)
  }
  const shared = sharedWords(teams.flatMap((team) => [team.home, team.away]))
  const words = new Set(byWord.keys())
  return { teams, shared, known, byWord, byName, ...spellingsOf(words), words }
}

/**
 * The near-spelling index and the guide words already looked up in it, kept from one feed answer to the next
 * while the feed's words stay the same: each answer (every few minutes) is a new array of fixtures, and
 * looking every guide word up again was most of the Sport page's wait.
 */
let spellings: { key: string; near: NearIndex; seen: Map<string, string | null>; texts: Map<string, TextReading> } | null = null
function spellingsOf(words: ReadonlySet<string>): Pick<Feed, 'near' | 'seen' | 'texts'> {
  const key = [...words].sort().join(' ')
  if (spellings?.key !== key) spellings = { key, near: nearIndex(words), seen: new Map(), texts: new Map() }
  return { near: spellings.near, seen: spellings.seen, texts: spellings.texts }
}

/**
 * One reading a feed answer: the pages work the matches out every few minutes from the same answer, and
 * folding thousands of names each time held the JavaScript thread.
 */
const feeds = new WeakMap<readonly FeedFixture[], Feed>()
function feedOf(fixtures: readonly FeedFixture[]): Feed {
  let feed = feeds.get(fixtures)
  if (!feed) {
    feed = readFeed(fixtures)
    feeds.set(fixtures, feed)
  }
  return feed
}

/**
 * Turkish clubs go by a name with and without "spor" (the feed's "Amed" is the guide's "Amedspor", its
 * "Çorum FK" the guide's "Çorumspor"), so a word also stands for itself with the ending on or off.
 */
const SPOR = 'spor'
const MIN_STEM = 4
/** A word as itself, with "spor" on, and with it off. */
const forms = (word: string): string[] =>
  word.endsWith(SPOR) && word.length - SPOR.length >= MIN_STEM ? [word, word + SPOR, word.slice(0, -SPOR.length)] : [word, word + SPOR]
const carries = (words: Side, word: string): boolean => forms(word).some((form) => words.has(form))

const hits = (words: Side, side: Side): string[] => [...side].filter((word) => carries(words, word))

/**
 * Both sides named in [first] and [second] (the same words for a title): each by a word, the two by different
 * words ("Nilüfer Belediyespor - İzmir Belediyespor" is not every pair of municipal clubs), and one at
 * least by a word that is not many clubs'.
 */
function namesBoth(first: Side, second: Side, home: Side, away: Side): boolean {
  const named = [...hits(first, home), ...hits(second, away)]
  return hits(first, home).length > 0 && hits(second, away).length > 0 && new Set(named).size > 1 && named.some((word) => !isWeak(word))
}

const namesAlone = (words: Side, side: Side, shared: Side): boolean => [...side].some((word) => isAlone(word, shared) && words.has(word))

/**
 * Whether a programme can be a fixture's by the kind of its sides. A youth or second team's game is always
 * said so. A women's is too, unless both sides are named and nothing says another sport: "VakıfBank -
 * Eczacıbaşı" needs no word for it.
 */
function kindFits(fixture: TeamKind, said: TeamKind, bothNamed: boolean, sportAgrees: boolean): boolean {
  if (fixture.youth !== said.youth || fixture.reserve !== said.reserve) return false
  if (fixture.women === said.women) return true
  return fixture.women && bothNamed && sportAgrees
}

type SportChannel = Pick<Channel, 'id' | 'name' | 'logo' | 'group' | 'epgId'>

/** What a programme says, read once however many fixtures ask. */
type Reading = {
  title: Set<string>
  /** The title's words and the description's. */
  all: Set<string>
  sport: Sport | null
  parsed: ParsedFixture | null
  kind: TeamKind
}

/** A programme on its channel, with its words; the rest of its reading waits for a fixture that asks. */
type Entry = { channel: SportChannel; programme: Programme; all: Set<string>; feed: Feed; text: TextReading }

/**
 * A guide text's words as the feed's: each word, two neighbours as one ("Kızıl Yıldız", "Man Utd"), and the
 * feed's spelling of a word one letter off it (teamAliases.ts).
 */
const guideWords = (text: string, feed: Feed): Set<string> => withNearWords(pairedWords(text), feed.words, feed.near, feed.seen)

function readText(text: string, feed: Feed): TextReading {
  const all = guideWords(text, feed)
  const named: string[] = []
  for (const word of all) for (const form of forms(word)) if (feed.byWord.has(form)) named.push(form)
  return { all, forms: named }
}

/** A guide match's side as teamWords reads it, with its joined neighbours and the feed's near spellings. */
function sideWords(name: string, feed: Feed): Set<string> {
  const words = teamWords([name])
  for (const word of pairedWords(name)) if (word.length >= 5 && feed.words.has(word)) words.add(word)
  return withNearWords(words, feed.words, feed.near, feed.seen)
}

function readingOf(entry: Entry): Reading {
  const { programme } = entry
  // Kept with the text, so a programme the guide repeats (copies, re-runs) and the next reading reuse it.
  entry.text.reading ??= {
    title: guideWords(programme.title, entry.feed),
    all: entry.all,
    sport: detectSport(programme.title, programme.description),
    parsed: parseFixture(programme.title),
    kind: programmeKind(programme.title, programme.description)
  }
  return entry.text.reading
}

/**
 * Whether a programme that names [named] has, for its other side, a team the feed knows that is not
 * [other]: "Galatasaray - Kasımpaşa" is not Galatasaray's game against Eyüpspor at the same hour.
 */
function namesAnotherTeam(parsed: ParsedFixture, named: Side, other: Side, known: Side): boolean {
  const sides = [teamWords([parsed.home]), teamWords([parsed.away])]
  const rest = sides.filter((side) => hits(side, named).length === 0)
  return rest.some((side) => [...side].some((word) => known.has(word) && !carries(other, word)))
}

/**
 * How a programme at the fixture's hour names it: both sides in its title, or one side alone in its title
 * or description, as guides write the other in Turkish ("Kopenhag") or leave it out ("UEFA Konferans Ligi:
 * Trabzonspor"). Null when it does not, or when it says another sport, another kind of side or another
 * opponent: one name is a club's every team.
 */
function programmeNames(reading: Reading, team: Team, shared: Side, known: Side): 'both' | 'one' | null {
  const { fixture, home, away, kind } = team
  const said = reading.sport
  if (namesBoth(reading.title, reading.title, home, away)) {
    // A sport named outright is that sport's game between the same clubs; "lig" alone is anyone's.
    if (said && said !== fixture.sport && said !== 'football') return null
    return kindFits(kind, reading.kind, true, said === null || said === fixture.sport) ? 'both' : null
  }
  const homeAlone = namesAlone(reading.all, home, shared)
  if (!homeAlone && !namesAlone(reading.all, away, shared)) return null
  // One side alone counts only in a programme that reads as a match ("A - B", or a competition named):
  // "Sabah" is a club in Malaysia and the morning news in Turkey.
  if (!said && !reading.parsed) return null
  // A club's name alone is its football team's, unless the programme says the fixture's own sport.
  if (fixture.sport === 'football' ? said !== null && said !== 'football' : said !== fixture.sport) return null
  if (!sameKind(kind, reading.kind)) return null
  if (reading.parsed) {
    if (reading.parsed.tag === 'replay' || reading.parsed.tag === 'highlights') return null
    const [named, other] = homeAlone ? [home, away] : [away, home]
    if (namesAnotherTeam(reading.parsed, named, other, known)) return null
  }
  return 'one'
}

/** A channel that shows a fixture: how sure it is the live broadcast, and how well the programme names it. */
type Showing = {
  channel: SportChannel
  programme: Programme
  /** The competition as the programme's title gives it. */
  league: string | null
  rank: number
  claim: number
}

/** Sharper pictures first among the channels that show the same match. */
export const qualityRank = (name: string): number => (/4k|uhd/i.test(name) ? 0 : /fhd/i.test(name) ? 1 : /hd|ᴴᴰ/i.test(name) ? 2 : 3)

/** A programme that names one side only ranks after every one that names both. */
const ONE_SIDE_RANK = 20
/** A replay or highlights slot of the same game at the same hour is not the broadcast to open. */
const NOT_LIVE_RANK = 10

/** A programme's key among the guide's texts: title and description apart, as the reading tells them apart. */
const textKey = (programme: Programme): string => `${programme.title}\u0001${programme.description}`

/**
 * Reads the guide's texts for matchFixtures ahead of it, for [budgetMs] at most, and says whether every one is
 * read. The first reading of a big guide (tens of thousands of programmes, each folded and its words looked up
 * among the feed's spellings) took over a second of the main process; called again and again with a pause
 * between, it leaves the main process free to answer the window, and matchFixtures then finds every text read.
 */
export function readGuideTexts(
  fixtures: readonly FeedFixture[],
  channels: readonly SportChannel[],
  programmesOf: (epgId: string) => readonly Programme[],
  budgetMs: number,
  clock: () => number = performance.now.bind(performance)
): boolean {
  const started = clock()
  let read = 0
  // A new answer's sides are folded first, a slice at a time too: readFeed then finds them folded. Only a
  // fixture not folded yet counts towards the slice, so the next call goes on where this one stopped.
  if (!feeds.has(fixtures))
    for (const fixture of fixtures) {
      if (sides.has(fixture.home.join('\n')) && sides.has(fixture.away.join('\n')) && kinds.has([...fixture.home, ...fixture.away].join('\n')))
        continue
      sideOf(fixture.home)
      sideOf(fixture.away)
      kindOf(fixture)
      if (++read % TEXTS_PER_CLOCK === 0 && clock() - started >= budgetMs) return false
    }
  const feed = feedOf(fixtures)
  for (const channel of channels) {
    if (!channel.epgId) continue
    for (const programme of programmesOf(channel.epgId)) {
      const key = textKey(programme)
      if (feed.texts.has(key)) continue
      feed.texts.set(key, readText(`${programme.title} ${programme.description}`, feed))
      // The clock is read every few texts: reading it costs about as much as a short text.
      if (++read % TEXTS_PER_CLOCK === 0 && clock() - started >= budgetMs) return false
    }
  }
  return true
}
const TEXTS_PER_CLOCK = 16

/**
 * The feed's fixtures on the channels whose guide shows them, each with the other channels that do as
 * alternatives. A fixture no channel's guide names is left out: there is nothing to play. A programme
 * goes to one fixture, the one it names best, so a club's other game of the hour does not land on it too.
 */
export function matchFixtures(
  fixtures: readonly FeedFixture[],
  channels: readonly SportChannel[],
  programmesOf: (epgId: string) => readonly Programme[],
  now: number
): Match[] {
  const feed = feedOf(fixtures)
  const { teams, shared, known } = feed
  // A guide repeats its texts (copies of a channel, a match aired again): each is read into words once.
  // Kept for the next reading only as far as this guide still has the text, so the store follows the guide.
  const wordsOf = new Map<string, TextReading>()
  // The programmes by each team word they carry: a fixture then looks only at those that name a side of
  // it, on any channel (a big match is as often on a general channel as on a sport one), and the
  // thousands of fixtures no guide names cost nothing.
  const naming = new Map<string, Entry[]>()
  for (const channel of channels) {
    if (!channel.epgId) continue
    for (const programme of programmesOf(channel.epgId)) {
      // Title and description apart in the key: the reading tells the title's words from the description's.
      const key = textKey(programme)
      let read = wordsOf.get(key)
      if (!read) {
        read = feed.texts.get(key) ?? readText(`${programme.title} ${programme.description}`, feed)
        wordsOf.set(key, read)
      }
      const entry: Entry = { channel, programme, all: read.all, feed, text: read }
      for (const form of read.forms) file(naming, form, entry)
    }
  }

  feed.texts.clear()
  for (const [text, words] of wordsOf) feed.texts.set(text, words)

  const placed: { team: Team; showings: Showing[] }[] = []
  for (const team of teams) {
    const { fixture } = team
    if (fixture.state === 'post' || !team.home.size || !team.away.size) continue
    const entries = new Set<Entry>()
    for (const word of [...team.home, ...team.away]) {
      for (const entry of naming.get(word) ?? [])
        if (atKickoff(entry.programme.start, entry.programme.stop, fixture.start)) entries.add(entry)
    }
    if (!entries.size) continue
    // One showing a channel: the programme on at kick-off, else its earliest that names the match.
    const byChannel = new Map<number, Showing>()
    const holds = (programme: Programme): boolean => programme.start <= fixture.start && programme.stop > fixture.start
    for (const entry of [...entries].sort((a, b) => a.programme.start - b.programme.start)) {
      const { channel, programme } = entry
      const has = byChannel.get(channel.id)
      if (has && (holds(has.programme) || !holds(programme))) continue
      const reading = readingOf(entry)
      const named = programmeNames(reading, team, shared, known)
      if (named === null) continue
      // A slot that opens long before kick-off is the match's only when it names both sides.
      const apart = Math.abs(programme.start - fixture.start)
      if (apart > KICKOFF_SLACK_MS && named !== 'both') continue
      const sure = named === 'both' ? 0 : ONE_SIDE_RANK
      const notLive = reading.parsed?.tag === 'replay' || reading.parsed?.tag === 'highlights'
      byChannel.set(channel.id, {
        channel,
        programme,
        league: reading.parsed?.league ?? null,
        rank: sure + (notLive ? NOT_LIVE_RANK : 0) + qualityRank(channel.name),
        // Both sides before one, then the sport and kind the programme says, then the nearer kick-off.
        claim: sure + (reading.sport === fixture.sport ? 0 : 2) + (sameKind(team.kind, reading.kind) ? 0 : 1) + apart / EARLY_SLOT_MS
      })
    }
    if (byChannel.size) placed.push({ team, showings: [...byChannel.values()] })
  }

  const claimed = new Map<Programme, { team: Team; claim: number }>()
  for (const { team, showings } of placed) {
    for (const showing of showings) {
      const best = claimed.get(showing.programme)
      if (!best || showing.claim < best.claim) claimed.set(showing.programme, { team, claim: showing.claim })
    }
  }

  const matches: Match[] = []
  for (const { team, showings: found } of placed) {
    const { fixture } = team
    const showings = found.filter((showing) => claimed.get(showing.programme)?.team === team).sort((a, b) => a.rank - b.rank)
    const best = showings[0]
    if (!best || fixtureOver(fixture, best.programme.stop, now)) continue
    const live = fixtureOn(fixture, best.programme.stop, now)
    matches.push({
      channelId: best.channel.id,
      channelName: best.channel.name,
      channelLogo: best.channel.logo,
      league: best.league ?? fixture.league ?? best.channel.group,
      sport: fixture.sport,
      home: fixture.home[0] ?? '',
      away: fixture.away[0] ?? '',
      start: fixture.start,
      stop: Math.max(best.programme.stop, fixture.start + usualLength(fixture.sport)),
      live,
      clock: live ? feedClock(fixture, now) : null,
      tag: live ? 'live' : 'scheduled',
      score: fixture.score,
      homeLogo: fixture.homeLogo,
      awayLogo: fixture.awayLogo,
      verified: true,
      description: best.programme.description || null,
      alternatives: showings.slice(1).map((showing) => ({ channelId: showing.channel.id, channelName: showing.channel.name }))
    })
  }
  return matches
}

const PLAIN: TeamKind = { women: false, youth: false, reserve: false }

/**
 * A match read from the guide alone, with what the check needs beside it: whether the guide named its
 * sport ("other" from the guide, darts or snooker, is a sport named), what kind of sides it says, and
 * whether its title says the game is shown live ("CANLI").
 */
export type GuideMatch = {
  match: Match
  known: boolean
  kind: TeamKind
  marked: boolean
  /**
   * A list of the games to be played names this channel for it (officialSchedule.ts): it is that game at
   * that hour, whatever the feed makes of its sides. With shownAgain and the replay tag, a broadcaster's own
   * listing that gives both sides of the game it shows again: that showing, whatever its sides play at that hour.
   */
  listed?: boolean
  /** Its title itself says the game is shown again ("/ Tekrar"), rather than a channel's habits telling (readGuide). */
  shownAgain?: boolean
  /** Whose own listing it is from (officialSchedule.ts broadcasterOf); none for a panel's guide. */
  broadcaster?: string
}

/** Both of a guide match's sides named by a fixture's two, either way round. */
const namesPair = (home: Side, away: Side, team: Team): boolean =>
  namesBoth(home, away, team.home, team.away) || namesBoth(home, away, team.away, team.home)

/**
 * One of a guide match's sides named by a word that is a fixture side's alone, while its other side is not
 * another team the feed knows: the guide wrote the opponent its own way, or left it out.
 */
function namesOne(home: Side, away: Side, team: Team, shared: Side, known: Side): boolean {
  const ways: [Side, Side][] = [
    [team.home, team.away],
    [team.away, team.home]
  ]
  const one = (mine: Side, rest: Side): boolean =>
    ways.some(([side, other]) => namesAlone(mine, side, shared) && ![...rest].some((word) => known.has(word) && !carries(other, word)))
  return one(home, away) || one(away, home)
}

/** How far a listed game's kick-off may be from the feed's: both give the kick-off itself, not a slot. */
const LISTED_SLACK_MS = 15 * 60_000
/** Past that, how near the same two sides' game must be to be the listed one under another hour. */
const LISTED_SAME_GAME_MS = 3 * 3600_000
/** The shortest start of a name that stands for it ("Man." for Manchester), and the shortest end ("gladbach"). */
const MIN_SHORT = 3
const MIN_TAIL = 5

/** One of [mine] is a short form of one of [theirs]: its start, or (a longer one) its end. */
const shortFor = (mine: Side, theirs: Side): boolean =>
  [...mine].some(
    (short) =>
      short.length >= MIN_SHORT &&
      [...theirs].some(
        (full) => full.length > short.length && (full.startsWith(short) || (short.length >= MIN_TAIL && full.endsWith(short)))
      )
  )

/**
 * A listed game's sides as a fixture's, the way a bookmaker shortens them: one named outright and the other
 * by a short form ("Man. City - Chelsea", "M'gladbach - E. Frankfurt", "Dep. La Coruna - Ath Bilbao"). Only
 * for a game listed at the fixture's own kick-off: a short form alone would be many clubs'.
 */
function namesShort(home: Side, away: Side, team: Team): boolean {
  const way = (first: Side, second: Side): boolean =>
    (hits(home, first).length > 0 && shortFor(away, second)) || (hits(away, second).length > 0 && shortFor(home, first))
  return way(team.home, team.away) || way(team.away, team.home)
}

/**
 * A UEFA club cup game the complete football list does not have, though it lists that hour's games:
 * an old one shown again (tabii Spor airs "LASK - Fenerbahçe | UEFA Şampiyonlar Ligi Grup Maçları" on a
 * Sunday). Every game of the Champions, Europa and Conference League is in the list, under names the guide's
 * pair with, so one it lacks is not played then. Not when the title says it is live, nor for youth or women's
 * sides (their cups are less sure to be listed), nor past the list's last kick-off (tomorrow not read yet).
 */
export function oldCupGame(match: Pick<Match, 'start' | 'league'>, marked: boolean, sport: Sport, said: TeamKind, footballUntil: number): boolean {
  return (
    sport === 'football' &&
    !marked &&
    !said.youth &&
    !said.women &&
    !said.reserve &&
    match.start <= footballUntil &&
    isUefaClubCup(match.league)
  )
}

/** A game's two sides as one key, whichever is named first; null when a name holds no word of its own. */
function pairKey(home: string, away: string): string | null {
  const sides = [teamIdentity(home), teamIdentity(away)]
  return sides.every(Boolean) ? sides.sort().join('|') : null
}

/**
 * The games each broadcaster's own listings mark as shown again, for the showings of them it left unmarked: null for
 * a guide's entry, which no broadcaster vouches for.
 */
const replayKey = ({ broadcaster, match }: GuideMatch): string | null => {
  const pair = broadcaster === undefined ? null : pairKey(match.home, match.away)
  return pair && `${broadcaster}|${pair}`
}

/**
 * The guide's matches checked against the feed.
 *
 * One the feed also has is dropped when the feed's copy was placed on a channel or the game is over, and
 * otherwise becomes the feed's game on the guide's channel: its sides, kick-off, sport, score and logos
 * (the guide's hour is its slot's, build-up included). One whose two sides play at another time in the
 * feed is that game shown again (or its build-up, left out when it runs up to the kick-off); the feed
 * holds yesterday's games for it, as channels repeat them the next day under the old title. One of whose
 * sides plays another game that day is a replay too, and so is a UEFA club cup game the feed lacks at an
 * hour it covers (oldCupGame).
 *
 * A football game the complete list of its day does not have is a replay as well, as the app will not call new
 * what is not played that day. Not when its title says it is live; when a game at that hour carries a word of either
 * side (it may be that one, spelled otherwise); when neither side is a club the feed or its own name tells (a
 * country in Turkish, a panel's own fixtures); or in what the list does not hold in full (friendlies, futsal,
 * women's and youth sides). Those are listed, without being called live where the feed knows a side.
 * A match a list of the games to be played puts on its channel (listed) is kept as it is.
 *
 * An entry of no known sport that the feed does not know is a replay once the football feed answered, unless its
 * own title says it is shown live: the app cannot vouch for it as a live game, and dropping it lost real matches.
 * Its sport is the one the feed knows its sides by, or none (never football by default). A programme whose title
 * only looks like a match stays out ("Vicky Chakalaka - From Stage to Track"): a broadcaster's own listing is taken
 * at its word unless it reads as a show, and an entry of the panel's guide needs a club on one side.
 *
 * A replay listed with both its sides (listed and shownAgain, with the replay tag) is always kept, and looked
 * at before any fixture is taken for it: under the feed's names, saying when it aired, where the feed has the
 * two sides' game played before it, and as its listing gives it otherwise.
 */
export function checkGuideMatches(
  guideMatches: readonly GuideMatch[],
  fixtures: readonly FeedFixture[],
  feedMatches: readonly Match[],
  now: number
): Match[] {
  const feed = feedOf(fixtures)
  const { shared, known, byWord, byName } = feed
  const placed = new Set(feedMatches.map((feed) => `${feed.start}|${feed.home}`))
  const footballRead = fixtures.some((fixture) => fixture.sport === 'football')
  const complete = new Set(fixtures.filter((fixture) => fixture.id.startsWith(COMPLETE_FEED)).map((fixture) => fixture.sport))
  // The latest kick-off of the complete football list: up to it, the feed holds every game of the big cups.
  const footballUntil = fixtures.reduce(
    (latest, fixture) =>
      fixture.sport === 'football' && fixture.id.startsWith(COMPLETE_FEED) ? Math.max(latest, fixture.start) : latest,
    -Infinity
  )
  const listedDays = footballDays(fixtures, COMPLETE_FEED)
  const shownAgain = new Set(guideMatches.filter((each) => each.shownAgain).map(replayKey))
  /**
   * The one sport the feed knows both sides by. The feed reaches from yesterday to tomorrow, so a club or a town may
   * be in it for its other team only: one side tells nothing, and a sport other than football must be all that either
   * side is known by.
   */
  const sportOf = (home: string, away: string, said: TeamKind): Sport | null => {
    const played = (name: string): Set<Sport> =>
      new Set((byName.get(teamIdentity(name)) ?? []).filter((team) => sameKind(team.kind, said)).map((team) => team.fixture.sport))
    const [first, second] = [played(home), played(away)]
    const [shared, ...more] = [...first].filter((sport) => second.has(sport))
    if (!shared || more.length) return null
    return shared === 'football' || (first.size === 1 && second.size === 1) ? shared : null
  }
  const kept: Match[] = []
  for (const guideMatch of guideMatches) {
    const { match: listed, known: sportNamed, kind, marked, listed: onList } = guideMatch
    /* The mobile reading of a guide match: a sport it does not name is null. */
    const match = { ...listed, sport: sportNamed ? listed.sport : null, kind, marked }
    const said = match.kind ?? PLAIN
    const home = sideWords(match.home, feed)
    const away = sideWords(match.away, feed)
    // Only the fixtures that carry a word of either side can be its game.
    const teams = [...new Set([...home, ...away].flatMap((word) => forms(word).flatMap((form) => byWord.get(form) ?? [])))]
    // Both sides named is the game whatever sport the guide's words suggest ("THY Avrupa Ligi" reads as
    // football's); only a sport it names outright is another game. One side alone is its own sport's only.
    const pairSport = ({ fixture }: Team): boolean => !match.sport || match.sport === 'football' || match.sport === fixture.sport
    const oneSport = ({ fixture }: Team): boolean => !match.sport || match.sport === fixture.sport
    // A club's name alone is its football team's, unless the guide says the sport: "LASK - Austria Wien" is not
    // the basketball game of BK Rapid Wien at the same hour.
    const aloneSport = ({ fixture }: Team): boolean => (match.sport ? match.sport === fixture.sport : fixture.sport === 'football')
    const pairs = (team: Team): boolean =>
      pairSport(team) && namesPair(home, away, team) && kindFits(team.kind, said, true, !match.sport || match.sport === team.fixture.sport)
    const replay = (): Match => ({ ...listed, live: false, clock: null, tag: 'replay' })
    /** The replay as a showing of the feed's game: under its names (the guide's can carry half its title). */
    const replayOf = (fixture: FeedFixture): Match => ({
      ...replay(),
      sport: fixture.sport,
      home: fixture.home[0] ?? match.home,
      away: fixture.away[0] ?? match.away,
      homeLogo: fixture.homeLogo,
      awayLogo: fixture.awayLogo,
      // Played before this showing: the Replays view says when it aired.
      ...(fixture.start < match.start ? { airedAt: fixture.start } : {})
    })
    // The broadcaster's own word for the game it shows again, both sides given (officialMatches): no fixture
    // is looked up for it, so a live game of one of its sides at that hour does not swallow it ("Bayer
    // Leverkusen - Besiktas" during Beşiktaş's cup game), and nothing below leaves it out. shownAgain is part
    // of the test: a listed game that only carries a guide's replay tag is not this, and is checked against
    // the feed like any listed game.
    if (onList && guideMatch.shownAgain && match.tag === 'replay') {
      // The game itself is the last one the two sides played before this showing.
      const [aired] = teams
        .filter((team) => team.fixture.start < match.start && pairs(team))
        .map((team) => team.fixture)
        .sort((a, b) => b.start - a.start)
      if (aired) kept.push(replayOf(aired))
      else kept.push(sportNamed ? listed : { ...listed, sport: sportOf(match.home, match.away, said) ?? 'other' })
      continue
    }
    const game =
      teams.find((team) => atKickoff(match.start, match.stop, team.fixture.start) && pairs(team)) ??
      teams.find(
        (team) =>
          Math.abs(team.fixture.start - match.start) <= KICKOFF_SLACK_MS &&
          aloneSport(team) &&
          sameKind(team.kind, said) &&
          namesOne(home, away, team, shared, known)
      ) ??
      (onList
        ? teams.find(
            (team) =>
              Math.abs(team.fixture.start - match.start) <= LISTED_SLACK_MS &&
              oneSport(team) &&
              sameKind(team.kind, said) &&
              namesShort(home, away, team)
          )
        : undefined)
    if (game) {
      const { fixture } = game
      // The feed has it; drop the guide's copy unless the feed's could not be placed on a channel.
      if (placed.has(`${fixture.start}|${fixture.home[0]}`) || fixtureOver(fixture, match.stop, now)) continue
      if (match.tag === 'replay' || match.tag === 'highlights') {
        kept.push(listed)
        continue
      }
      const live = fixtureOn(fixture, match.stop, now)
      kept.push({
        ...listed,
        sport: fixture.sport,
        home: fixture.home[0] ?? match.home,
        away: fixture.away[0] ?? match.away,
        start: fixture.start,
        stop: Math.max(match.stop, fixture.start + usualLength(fixture.sport)),
        live,
        clock: live ? feedClock(fixture, now) : null,
        tag: live ? 'live' : 'scheduled',
        score: fixture.score,
        homeLogo: fixture.homeLogo,
        awayLogo: fixture.awayLogo,
        verified: true
      })
      continue
    }
    // A list of the games to be played holds no replay and no build-up: the game is on that channel then,
    // though the feed does not have it or writes its sides another way.
    if (onList) {
      // The feed may have the game at another hour (one of the two is wrong): its names and logos still fit.
      const same = teams.find((team) => pairs(team) && Math.abs(team.fixture.start - match.start) <= LISTED_SAME_GAME_MS)?.fixture
      kept.push(
        same
          ? {
              ...listed,
              sport: same.sport,
              home: same.home[0] ?? match.home,
              away: same.away[0] ?? match.away,
              homeLogo: same.homeLogo,
              awayLogo: same.awayLogo
            }
          : listed
      )
      continue
    }
    // A programme of the two sides that runs up to their kick-off is the build-up to the game, which has
    // its own row: "Maç Önü: Galatasaray - Fenerbahçe" an hour before it is no second match.
    const leadsIn = teams.some(
      (team) => team.fixture.start > match.start && team.fixture.start <= match.stop + KICKOFF_SLACK_MS && pairs(team)
    )
    if (leadsIn) continue
    // The same two sides at another hour: the game itself, shown again or ahead of its day, under the
    // feed's names for it.
    const again = teams.find(pairs)?.fixture
    if (again) {
      kept.push(replayOf(again))
      continue
    }
    const knows = (side: Side): boolean => [...side].some((word) => known.has(word))
    const isClub = (name: string, words: Side): boolean => knows(words) || byName.has(teamIdentity(name)) || isClubName(name)
    const hasClub = isClub(match.home, home) || isClub(match.away, away)
    if (!match.sport && footballRead && !match.marked) {
      const key = replayKey(guideMatch)
      const isMatch =
        match.tag !== 'highlights' && (guideMatch.broadcaster !== undefined || hasClub) && !looksLikeShow(match)
      if (isMatch || (key && shownAgain.has(key))) kept.push({ ...replay(), sport: sportOf(match.home, match.away, said) ?? 'other' })
      continue
    }
    // A guide match of no known sport is taken for football, as its clock is.
    const sport = match.sport ?? 'football'
    const busy = [match.home, match.away]
      .flatMap((name) => byName.get(teamIdentity(name)) ?? [])
      .some(
        ({ fixture, kind }) => fixture.sport === sport && sameKind(kind, said) && Math.abs(fixture.start - match.start) <= restOf(sport)
      )
    // A game at this hour with a word of either side may be this one, spelled another way: a live game is not hidden.
    const mayBeOn = (): boolean => teams.some((team) => Math.abs(team.fixture.start - match.start) <= KICKOFF_SLACK_MS)
    const isMissing =
      match.sport === 'football' &&
      !match.marked &&
      match.tag !== 'highlights' &&
      sameKind(said, PLAIN) &&
      hasClub &&
      // A slot may open before its kick-off, so one just before midnight can be the next day's game.
      [match.start, match.start + KICKOFF_SLACK_MS].every((time) => listedDays.has(turkishDay(time))) &&
      !isUncoveredFootball(match.league, match.home, match.away, match.description) &&
      !mayBeOn()
    if (busy || isMissing || oldCupGame(match, match.marked, sport, said, footballUntil)) kept.push(replay())
    else if (complete.has(sport) && !match.marked && (knows(home) || knows(away)))
      kept.push({ ...listed, live: false, clock: null, tag: match.tag === 'live' ? 'scheduled' : match.tag })
    else kept.push(listed)
  }
  return kept
}
