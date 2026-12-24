import type { Match } from '../shared/types'
import { type FeedFixture, turkishDay } from './fixtureFeed'
import { foldName } from './teamNames'

/*
 * What tells a game shown again from a live one, a friendly or a programme that is no match, for a broadcast no
 * fixture fits and nothing marks (matchFixtures.ts checkGuideMatches; the rules are the phones' and TVs' too).
 */

/** Words of a club's name, beside a word of its own: "Yeşilova FK", "Akbelen Belediyesi". */
const CLUB_WORDS = new Set(['spor', 'fk', 'fc', 'sk', 'sc', 'bld', 'belediye', 'belediyesi', 'idmanyurdu', 'gucu'])
/** "Akbelenspor": the word is the club's name itself. */
const CLUB_NAME = /\p{L}{2,}spor$/u

/** Whether a side's name says itself that it is a club, for the many the feed's three days do not hold. */
export function isClubName(name: string): boolean {
  const words = foldName(name).split(' ')
  return words.some((word) => CLUB_NAME.test(word) || (words.length > 1 && CLUB_WORDS.has(word)))
}

/** The starts of words that name a programme about sport, folded. */
const SHOW_WORD =
  /(?<![\p{L}\p{N}])(?:program|studyo|studio|magazin|dergi|belgesel|documentar|haber|news|roportaj|soylesi|interview|basin(?!\p{L})|toplanti|press(?!\p{L})|conference(?!\p{L}| league)|antrenman|training|gundem|ozel(?!\p{L})|podcast)/u
/** Words of a sentence rather than of a team: "From Stage to Track". */
const SENTENCE_WORDS = new Set(['from', 'to', 'with', 'for', 'how', 'why', 'what', 'our', 'your', 'my', 'ile', 'icin', 'nasil'])

/** A longer description tells of a match ("... haberi"); one this short names the kind of programme: "Spor Programı". */
const KIND_MAX = 40

/** Whether what reads as two sides is a programme: by its sides, by what stands as its competition or by its kind. */
export function looksLikeShow({ home, away, league, description }: Pick<Match, 'home' | 'away' | 'league' | 'description'>): boolean {
  const sides = [foldName(home), foldName(away)]
  const kind = description && description.length <= KIND_MAX ? foldName(description) : ''
  return [...sides, foldName(league), kind].some((text) => SHOW_WORD.test(text)) || sides.some((side) => side.split(' ').some((word) => SENTENCE_WORDS.has(word)))
}

/** Football the day's list of fixtures does not hold in full, so a game missing from it says nothing. */
const UNCOVERED =
  /(?<![\p{L}\p{N}])(?:hazirlik|dostluk|friendl(?:y|ies)|amistoso|testspiel|freundschaftsspiel|futsal|beach|plaj|salon|indoor|legends?|efsane(?:ler)?|veteran(?:s|lar)?|amat(?:or|eur)s?|e ?spor|esports?|e ?futbol|e ?football)(?!\p{L})/u

export const isUncoveredFootball = (...texts: readonly (string | null | undefined)[]): boolean =>
  texts.some((text) => text && UNCOVERED.test(foldName(text)))

/** The Turkish days whose football the feed lists in full, by the games it has on them. */
export function footballDays(fixtures: readonly FeedFixture[], completeFeed: string): ReadonlySet<string> {
  return new Set(
    fixtures.filter((fixture) => fixture.sport === 'football' && fixture.id.startsWith(completeFeed)).map((fixture) => turkishDay(fixture.start))
  )
}
