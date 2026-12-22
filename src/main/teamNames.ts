/**
 * Team names as a fixture feed and a panel's guide write them, made comparable: folded to plain words, the
 * words that pick a team out of a title, and what kind of side a name is. A club is many teams (its men's
 * and women's, football and basketball, first team and under-19s), often playing on the same day, so a
 * name alone does not say which game a programme shows. *
 * Ported from the mobile app (packages/core teamNames.ts), which is the reference for the rules.
 */

/**
 * Words too common in club names to tell teams apart ("FC", "City", "United"), and the marks of a side's
 * kind (TeamKind reads those). Without them "Manchester City" is "manchester", which with the other side's
 * name still finds the one programme.
 */
const GENERIC = new Set([
  'fc',
  'cf',
  'sc',
  'sk',
  'ac',
  'as',
  'afc',
  'cd',
  'ud',
  'sv',
  'fk',
  'bk',
  'if',
  'vfl',
  'vfb',
  'tsg',
  'rb',
  'club',
  'de',
  'del',
  'la',
  'le',
  'the',
  'and',
  'city',
  'united',
  'utd',
  'real',
  'calcio',
  'spor',
  'sport',
  'football',
  'futbol',
  'kulubu',
  'women',
  'ladies',
  'men',
  'youth',
  'res',
  'reserves',
  'iii',
  'u15',
  'u16',
  'u17',
  'u18',
  'u19',
  'u20',
  'u21',
  'u22',
  'u23',
  // Turkish municipal clubs: "Afyon Bld.", "Bursa Büyükşehir Belediyespor".
  'bld',
  'belediye',
  'belediyesi',
  'belediyespor',
  'buyuksehir'
])

/** The legal forms among them, which a name is the same team with or without ("SK Sturm Graz"). */
const FORM = new Set([
  'fc',
  'cf',
  'sc',
  'sk',
  'ac',
  'as',
  'afc',
  'cd',
  'ud',
  'sv',
  'fk',
  'bk',
  'if',
  'club',
  'the',
  'kulubu'
])

/** Places and countries Turkish guides name in Turkish, as the feeds name them in English. */
const EXONYMS: Record<string, string[]> = {
  munich: ['munih'],
  munchen: ['munih'],
  cologne: ['koln'],
  lisbon: ['lizbon'],
  moscow: ['moskova'],
  turkey: ['turkiye'],
  turkiye: ['turkey'],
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
  scotland: ['iskocya'],
  wales: ['galler'],
  ireland: ['irlanda'],
  poland: ['polonya'],
  sweden: ['isvec'],
  norway: ['norvec'],
  denmark: ['danimarka'],
  finland: ['finlandiya'],
  iceland: ['izlanda'],
  hungary: ['macaristan'],
  czechia: ['cekya'],
  serbia: ['sirbistan'],
  romania: ['romanya'],
  bulgaria: ['bulgaristan'],
  ukraine: ['ukrayna'],
  russia: ['rusya'],
  georgia: ['gurcistan'],
  albania: ['arnavutluk'],
  kosovo: ['kosova'],
  slovakia: ['slovakya'],
  slovenia: ['slovenya'],
  brazil: ['brezilya'],
  argentina: ['arjantin'],
  japan: ['japonya'],
  morocco: ['fas'],
  egypt: ['misir'],
  internazionale: ['inter'],
  kobenhavn: ['kopenhag'],
  copenhagen: ['kopenhag'],
  belgrade: ['belgrad'],
  star: ['kizilyildiz'],
  zvezda: ['kizilyildiz'],
  prague: ['prag'],
  praha: ['prag'],
  warsaw: ['varsova'],
  warszawa: ['varsova'],
  bucharest: ['bukres'],
  bucuresti: ['bukres'],
  athens: ['atina'],
  kyiv: ['kiev'],
  seville: ['sevilla'],
  marseille: ['marsilya'],
  brugge: ['bruj'],
  bruges: ['brugge', 'bruj'],
  zurich: ['zurih'],
  geneva: ['cenevre'],
  olympiacos: ['olympiakos'],
  olympiakos: ['olympiacos'],
  // The short names Turkish guides give two clubs.
  barcelona: ['barca'],
  germain: ['psg']
}

/**
 * Words that stand for a team when both sides are named but not alone: they start many clubs' names ("Red
 * Star", "Red Bull Salzburg", "Inter" and "Inter d'Escaldes" on the same evening).
 */
const WEAK = new Set([
  'red',
  'star',
  'stars',
  'bull',
  'young',
  'boys',
  'saint',
  'union',
  'sporting',
  'athletic',
  'atletico',
  'olympic',
  'olympique',
  'dynamo',
  'dinamo',
  'racing',
  'stade',
  'borussia',
  'inter',
  'nacional',
  'national',
  'deportivo',
  'rapid',
  'universitatea',
  'university',
  'new',
  'san',
  'santa',
  'west',
  'villa',
  'state',
  'town',
  'basket',
  'hapoel',
  'maccabi',
  'academy'
])

/** A word this many different teams of the day carry is not one team's alone ("Paris", "Graz", "Rangers"). */
const SHARED_BY = 3

/** Letters that are no accented form of another, as plain ones: "København", "Łódź", "Fußball". */
const PLAIN_LETTERS: Record<string, string> = { ø: 'o', ł: 'l', đ: 'd', ß: 'ss', æ: 'ae', œ: 'oe' }

/** Lower case without accents, Turkish dotless i folded by hand, and only letters and digits left. */
export function foldName(value: string): string {
  return value
    .replace(/I/g, 'ı')
    .replace(/İ/g, 'i')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/[øłđßæœ]/g, (letter) => PLAIN_LETTERS[letter] ?? letter)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** A name folded and without its legal form, for telling whether two of them name one team. */
export const withoutForm = (name: string): string =>
  foldName(name)
    .split(' ')
    .filter((word) => !FORM.has(word))
    .join(' ')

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

/** A text's words, as teamWords folds them. */
export const textWords = (text: string): Set<string> => new Set(foldName(text).split(' '))

/** Whether a word is one of those many clubs' names start with. */
export const isWeak = (word: string): boolean => WEAK.has(word)

/**
 * Whether a word is one team's alone today: not one many clubs' names start with, and not one that [shared]
 * says several of the day's teams carry.
 */
export const isAlone = (word: string, shared: ReadonlySet<string>): boolean => !WEAK.has(word) && !shared.has(word)

/**
 * The words several different teams carry, from each team's own words in the order of its name. The same
 * club's other sides ("Fenerbahce" and "Fenerbahce W", whose marks teamWords drops) count once, and a word
 * that leads every name it is in is one club under its sponsors' names ("Partizan", "Partizan Mozzart Bet"),
 * not a word clubs share ("Real Madrid", "Atletico Madrid").
 */
export function sharedWords(teams: Iterable<ReadonlySet<string>>): Set<string> {
  const carriers = new Map<string, { teams: Set<string>; leads: boolean }>()
  for (const words of teams) {
    const team = [...words].sort().join(' ')
    let first = true
    for (const word of words) {
      const known = carriers.get(word)
      if (known) {
        known.teams.add(team)
        known.leads &&= first
      } else carriers.set(word, { teams: new Set([team]), leads: first })
      first = false
    }
  }
  const shared = new Set<string>()
  for (const [word, { teams: carrying, leads }] of carriers)
    if (carrying.size >= SHARED_BY && !leads) shared.add(word)
  return shared
}

/** A side other than a club's first men's team: its women's, a youth side, a second team. */
export type TeamKind = { women: boolean; youth: boolean; reserve: boolean }

/** One of [words] standing as a word of its own in a folded text. */
const asWord = (words: string, flags = 'u'): RegExp =>
  new RegExp(`(?<![\\p{L}\\p{N}])(?:${words})(?![\\p{L}\\p{N}])`, flags)

/** How the feeds mark a name: "Fenerbahce W", "Galatasaray U19", "Bayern München II", "Vakifbank 2 W". */
const WOMEN_NAMES = 'w|women|womens|ladies|fem|femenino|feminino|femminile'
const YOUTH_NAMES = 'u ?(?:1[5-9]|2[0-3])|youth'
const WOMEN_NAME = asWord(WOMEN_NAMES)
const YOUTH_NAME = asWord(YOUTH_NAMES)
const KIND_MARKS = asWord(`${WOMEN_NAMES}|${YOUTH_NAMES}`, 'gu')
const RESERVE_NAME = /(?:^jong |(?<![\p{L}\p{N}])(?:ii|iii|b|2|res|reserves?|am|amateurs?)$)/u
/** How a guide says it, in the competition's name more often than beside the sides. */
const WOMEN_SAID = asWord(
  'kadin|kadinlar|bayan|bayanlar|women|womens|woman|ladies|frauen|damen|femenino|femenina|feminin|feminine|femmes|dames|sultanlar|wnba|kbsl|wsl|nwsl'
)
const WOMEN_MARK = /\((?:k|w)\)/i
const YOUTH_SAID = asWord('u ?(?:1[5-9]|2[0-3])|gencler|genclik ligi|youth|paf|altyapi|primavera')
const RESERVE_SAID = asWord('ii|iii|rezerv|reserves?|jong')

/** What kind of sides a fixture's are, from how the feed names them. */
export function fixtureKind(names: readonly string[]): TeamKind {
  const folded = names.map(foldName)
  const women = folded.some((name) => WOMEN_NAME.test(name))
  const youth = folded.some((name) => YOUTH_NAME.test(name))
  // The mark of a second team ends the name once the other marks are off it: "fenerbahce 2 w".
  const reserve = folded.some((name) => RESERVE_NAME.test(name.replace(KIND_MARKS, ' ').trim()))
  return { women, youth, reserve }
}

/** What kind of sides a programme says it shows, in its title or description. */
export function programmeKind(title: string, description = ''): TeamKind {
  const said = foldName(`${title} ${description}`)
  return {
    women: WOMEN_SAID.test(said) || WOMEN_MARK.test(title),
    youth: YOUTH_SAID.test(said),
    reserve: RESERVE_SAID.test(said)
  }
}

/** Whether two kinds are the same kind of side. */
export const sameKind = (a: TeamKind, b: TeamKind): boolean =>
  a.women === b.women && a.youth === b.youth && a.reserve === b.reserve

/** A name as a team's own: its words bar the legal form, in one order. Two names of one team give the same. */
export const teamIdentity = (name: string): string =>
  foldName(name)
    .split(' ')
    .filter((word) => word.length > 1 && !FORM.has(word))
    .sort()
    .join(' ')

/**
 * Whether a guide's name is one of the feed's names for a team, word for word bar its legal form: "Sturm
 * Graz" is "SK Sturm Graz", and "Real Madrid" is not "Atletico Madrid" as their shared words would have it.
 */
export function sameTeam(name: string, feedNames: readonly string[]): boolean {
  const wanted = teamIdentity(name)
  return wanted !== '' && feedNames.some((feedName) => teamIdentity(feedName) === wanted)
}
