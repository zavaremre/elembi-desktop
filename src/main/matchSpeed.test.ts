import { describe, expect, it } from 'vitest'

import type { EpgEntry, Sport } from '../shared/types'
import type { FeedFixture } from './fixtureFeed'
import { checkGuideMatches, type GuideMatch, matchFixtures, readGuideTexts } from './matchFixtures'
import { nearIndex, nearWord } from './teamAliases'

/*
 * The fast placing (letter-bit prefilter, reused edit table, readings kept from one feed answer to the next)
 * must place exactly what the plain one did. The golden file was written by the placing as it stood before
 * the speed-up (main 57545ca), on a made-up day built to reach every path: exact titles, a letter off, two
 * letters off, aliases, one side named, replays, channel copies, long descriptions, a second feed answer
 * with the same games and a third with some gone. Ported from the mobile app's matchSpeed.test.ts idea.
 */

type Programme = EpgEntry & { channel: string }
type Channel = { id: number; name: string; logo: string | null; group: string; epgId: string | null }

const DAY = Date.UTC(2026, 11, 10)
const HOUR = 3600_000
const NOW = DAY + 17 * HOUR

/** A small seeded random, so the made-up day is the same on every run and every machine. */
function seeded(seed: number): () => number {
  let state = seed
  return () => (state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32
}

const CLUBS = [
  'Galatasaray', 'Fenerbahçe', 'Beşiktaş', 'Trabzonspor', 'Kasımpaşa', 'Başakşehir', 'Eyüpspor', 'Göztepe',
  'Samsunspor', 'Alanyaspor', 'Antalyaspor', 'Konyaspor', 'Kayserispor', 'Gaziantep FK', 'Rizespor', 'Sivasspor',
  'Amedspor', 'Bodrum FK', 'Manchester United', 'Manchester City', 'Tottenham Hotspur', 'Arsenal', 'Chelsea',
  'Liverpool', 'Newcastle United', 'Aston Villa', 'Brighton', 'Olympiacos', 'Feyenoord', 'Ajax', 'PSV Eindhoven',
  'Borussia Mönchengladbach', 'Bayer Leverkusen', 'Eintracht Frankfurt', 'Bayern München', 'RB Leipzig',
  'Real Madrid', 'Atlético Madrid', 'Barcelona', 'Sevilla', 'Real Betis', 'Villarreal', 'Juventus', 'Internazionale',
  'AC Milan', 'Napoli', 'Fiorentina', 'Crvena Zvezda', 'Partizan', 'Dinamo Zagreb', 'Sporting CP', 'Benfica',
  'FC Porto', 'Braga', 'Celtic', 'Rangers', 'Club Brugge', 'Anderlecht', 'Red Bull Salzburg', 'Rapid Wien',
  'LASK', 'Austria Wien', 'Slavia Praha', 'Sparta Praha', 'Ferencváros', 'Legia Warszawa', 'Lech Poznań',
  'Fenerbahçe Beko', 'Anadolu Efes', 'VakıfBank', 'Eczacıbaşı', 'Hull City', 'Leeds United', 'Sunderland'
]
/** How the guides write some of them: a letter off, two off, a short form, a Turkish name. */
const GUIDE_SPELLINGS: Record<string, string[]> = {
  Olympiacos: ['Olympiakos', 'Olimpiakos'],
  Feyenoord: ['Fejenoord', 'Feyenord'],
  'Borussia Mönchengladbach': ['Gladbach', 'Borussia Moenchengladbach'],
  'Manchester United': ['Man Utd', 'Manchester Utd'],
  'Tottenham Hotspur': ['Spurs', 'Tottenham'],
  'Crvena Zvezda': ['Kızıl Yıldız'],
  Beşiktaş: ['BJK', 'Besiktas'],
  Fenerbahçe: ['Fenerbahce', 'Fenerbahçee'],
  'Sporting CP': ['Sporting Lissabon'],
  Internazionale: ['Inter', 'Internazionalle'],
  'Bayer Leverkusen': ['Leverkusen', 'Bayer Leverkuzen'],
  Amedspor: ['Amed'],
  Ferencváros: ['Ferencvaros', 'Ferencvaroš']
}
const FILLER =
  'maç canlı yayın bu akşam stadyumda iki takım karşı karşıya geliyor teknik direktör kadro sakatlık hakem ' +
  'derbi puan tablosu lider haftanın karşılaşması özet yorum analiz studio röportaj taraftar tribün gol pozisyon ' +
  'live coverage of the match from the stadium with build up analysis and reaction after the final whistle ' +
  'belgesel haber hava durumu dizi film sinema müzik konser yemek programı'
const FILLER_WORDS = FILLER.split(' ')
const LEAGUES = ['Süper Lig', 'Premier League', 'UEFA Avrupa Ligi', 'LaLiga', 'Bundesliga', 'Serie A', 'UEFA Konferans Ligi']

type Day = { fixtures: FeedFixture[]; channels: Channel[]; guide: Map<string, Programme[]>; guideMatches: GuideMatch[] }

function madeUpDay(seed: number): Day {
  const random = seeded(seed)
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T
  const spelled = (club: string): string => (GUIDE_SPELLINGS[club] && random() < 0.6 ? pick(GUIDE_SPELLINGS[club]) : club)
  const filler = (words: number): string => Array.from({ length: words }, () => pick(FILLER_WORDS)).join(' ')

  const fixtures: FeedFixture[] = []
  for (let index = 0; index < 160; index++) {
    const home = pick(CLUBS)
    let away = pick(CLUBS)
    while (away === home) away = pick(CLUBS)
    const youth = random() < 0.08
    const sport: Sport = home.endsWith('Beko') || home === 'Anadolu Efes' ? 'basketball' : home === 'VakıfBank' ? 'volleyball' : 'football'
    const start = DAY + (12 + Math.floor(random() * 22)) * HOUR + (random() < 0.5 ? 30 * 60_000 : 0)
    fixtures.push({
      id: `espn:${index}`,
      sport,
      home: [youth ? `${home} U19` : home],
      away: [youth ? `${away} U19` : away],
      homeLogo: null,
      awayLogo: null,
      start,
      state: start + 2 * HOUR < NOW ? 'post' : start <= NOW ? 'in' : 'pre',
      clock: null,
      score: null,
      league: pick(LEAGUES)
    })
  }

  const channels: Channel[] = []
  const guide = new Map<string, Programme[]>()
  for (let index = 0; index < 40; index++) {
    const epgId = `ch${index}`
    const base = index % 3 === 0 ? `beIN SPORTS ${index}` : index % 3 === 1 ? `S Sport ${index}` : `Haber ${index}`
    channels.push({ id: index * 3 + 1, name: `${base} HD`, logo: null, group: 'Spor', epgId })
    // A copy of the same channel on the same guide, and one without a guide.
    if (index % 4 === 0) channels.push({ id: index * 3 + 2, name: `${base} FHD`, logo: null, group: 'Spor', epgId })
    if (index % 5 === 0) channels.push({ id: index * 3 + 3, name: `${base} SD`, logo: null, group: 'Spor', epgId: null })
    const programmes: Programme[] = []
    let at = DAY + 10 * HOUR
    while (at < DAY + 36 * HOUR) {
      const length = (1 + Math.floor(random() * 3)) * HOUR
      const game = random() < 0.55 ? pick(fixtures) : null
      const roll = random()
      let title: string
      let start = at
      if (!game) title = random() < 0.5 ? `Haber ${filler(2)}` : filler(3)
      else {
        // Put the game at its kick-off on most slots, elsewhere on others (re-runs, build-up).
        if (roll < 0.7) start = game.start - (random() < 0.3 ? 15 * 60_000 : 0)
        const home = spelled(game.home[0] ?? '')
        const away = spelled(game.away[0] ?? '')
        const league = pick(LEAGUES)
        title =
          roll < 0.35
            ? `${home} - ${away}`
            : roll < 0.5
              ? `${league}: ${home} - ${away}`
              : roll < 0.6
                ? `${league}: ${home}`
                : roll < 0.7
                  ? `${home} v ${away} (Canlı)`
                  : roll < 0.8
                    ? `${home} - ${away} (T)`
                    : roll < 0.9
                      ? `Maç Önü: ${home} - ${away}`
                      : `${home} x ${away}`
      }
      const description =
        random() < 0.5
          ? `${filler(40 + Math.floor(random() * 80))}${game && random() < 0.5 ? ` ${spelled(game.away[0] ?? '')} ${filler(10)}` : ''}`
          : ''
      programmes.push({ channel: epgId, title, description, start, stop: start + length })
      at += length
    }
    guide.set(epgId, programmes.sort((a, b) => a.start - b.start))
  }

  const guideMatches: GuideMatch[] = fixtures.slice(0, 50).map((fixture, index) => {
    const home = spelled(fixture.home[0] ?? '')
    const away = spelled(fixture.away[0] ?? '')
    const start = fixture.start + (index % 4 === 0 ? 3 * HOUR : 0)
    return {
      match: {
        channelId: 1000 + index,
        channelName: `Spor ${index}`,
        channelLogo: null,
        league: fixture.league ?? 'Spor',
        sport: fixture.sport,
        home: index % 7 === 0 ? home.slice(0, 4) + '.' : home,
        away,
        start,
        stop: start + 2 * HOUR,
        live: false,
        clock: null,
        tag: index % 5 === 0 ? 'replay' : 'scheduled',
        score: null,
        homeLogo: null,
        awayLogo: null,
        verified: false,
        description: null,
        alternatives: []
      },
      known: index % 3 !== 0,
      kind: { women: false, youth: false, reserve: false },
      marked: index % 6 === 0,
      listed: index % 9 === 0
    }
  })
  return { fixtures, channels, guide, guideMatches }
}

/** A placing in a form that diffs well in the golden file. */
function placing(day: Day, fixtures: readonly FeedFixture[]): { placed: string[]; checked: string[] } {
  const placed = matchFixtures(fixtures, day.channels, (epgId) => day.guide.get(epgId) ?? [], NOW)
  const checked = checkGuideMatches(day.guideMatches, fixtures, placed, NOW)
  const row = (match: (typeof placed)[number]): string =>
    [
      match.home,
      match.away,
      match.channelName,
      new Date(match.start).toISOString().slice(11, 16),
      match.tag,
      match.league,
      match.alternatives?.map((other) => other.channelName).join(',') ?? ''
    ].join(' | ')
  return { placed: placed.map(row), checked: checked.map(row) }
}

describe('matchFixtures speed-up', () => {
  it('places the same games as the plain placing, across feed answers', async () => {
    const day = madeUpDay(11)
    const first = placing(day, day.fixtures)
    // The next answer of the feed: a new array with the same games, as every refresh gives.
    const again = placing(
      day,
      day.fixtures.map((fixture) => ({ ...fixture }))
    )
    // A later answer with some games gone and one renamed.
    const later = day.fixtures.filter((_, index) => index % 5 !== 0).map((fixture) => ({ ...fixture }))
    const renamed = later[3]
    if (renamed) later[3] = { ...renamed, home: ['Leeds Utd'] }
    const changed = placing(day, later)
    // Back to the first answer's games after the change.
    const back = placing(
      day,
      day.fixtures.map((fixture) => ({ ...fixture }))
    )

    expect(first.placed.length).toBeGreaterThan(20)
    expect(again).toEqual(first)
    expect(back).toEqual(first)
    const other = placing(madeUpDay(29), madeUpDay(29).fixtures)
    await expect(JSON.stringify({ first, changed, other }, null, 1)).toMatchFileSnapshot('./__snapshots__/matchSpeed.golden.json')
  })
})

/** The plain edit table (insert, delete, change, swap two neighbours) nearWord's fast one must agree with. */
function distance(a: string, b: string): number {
  const table = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  const cell = (i: number, j: number): number => table[i]?.[j] ?? Number.POSITIVE_INFINITY
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let value = Math.min(cell(i - 1, j) + 1, cell(i, j - 1) + 1, cell(i - 1, j - 1) + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) value = Math.min(value, cell(i - 2, j - 2) + 1)
      const row = table[i]
      if (row) row[j] = value
    }
  return cell(a.length, b.length)
}

/** nearWord by the plain table: a single feed word close enough, else null. */
function slowNearWord(word: string, words: readonly string[]): string | null {
  if (word.length < 6 || /\d/.test(word)) return null
  const most = word.length >= 9 ? 2 : 1
  const close = words.filter(
    (other) =>
      other.length >= 6 && !/\d/.test(other) && other !== word && other.slice(0, 2) === word.slice(0, 2) &&
      Math.abs(other.length - word.length) <= most &&
      distance(word, other) <= most
  )
  return close.length === 1 ? (close[0] ?? null) : null
}

describe('nearWord', () => {
  it('finds the same spelling as the plain edit table, word for word', () => {
    const random = seeded(7)
    const letters = 'abcdeiklmnorstuyz'
    const word = (): string =>
      Array.from({ length: 6 + Math.floor(random() * 7) }, () => letters[Math.floor(random() * letters.length)]).join('')
    const feed = Array.from({ length: 200 }, () => `ka${word()}`)
    const index = nearIndex(feed)
    // Guide words near the feed's (a letter changed, dropped, added, two swapped) and unrelated ones.
    const guide = feed.flatMap((name) => {
      const at = 2 + Math.floor(random() * (name.length - 3))
      return [
        `${name.slice(0, at)}x${name.slice(at + 1)}`,
        `${name.slice(0, at)}${name.slice(at + 1)}`,
        `${name.slice(0, at)}q${name.slice(at)}`,
        `${name.slice(0, at)}${name[at + 1]}${name[at]}${name.slice(at + 2)}`,
        `ka${word()}`
      ]
    })
    let found = 0
    for (const text of guide) {
      const expected = slowNearWord(text, feed)
      if (expected) found++
      expect(nearWord(text, index)).toBe(expected)
    }
    expect(found).toBeGreaterThan(250)
  })
})

describe('readGuideTexts', () => {
  it('reads a slice at a time and leaves the placing unchanged', () => {
    const day = madeUpDay(41)
    const programmesOf = (epgId: string): Programme[] => day.guide.get(epgId) ?? []
    const expected = matchFixtures(day.fixtures, day.channels, programmesOf, NOW)
    expect(expected.length).toBeGreaterThan(10)
    // Another feed in between, so nothing of this one is kept; then a new answer with the same games,
    // read a few sides or texts per call.
    const other = madeUpDay(53)
    matchFixtures(other.fixtures, day.channels, programmesOf, NOW)
    const again = day.fixtures.map((fixture) => ({ ...fixture }))
    let ticks = 0
    let calls = 1
    while (!readGuideTexts(again, day.channels, programmesOf, 1, () => ticks++ * 1000)) {
      calls++
      expect(calls).toBeLessThan(10_000)
    }
    expect(calls).toBeGreaterThan(10)
    expect(matchFixtures(again, day.channels, programmesOf, NOW)).toEqual(expected)
    // Read once more: nothing left to read, and the same answer from the texts already read.
    expect(readGuideTexts(again, day.channels, programmesOf, 1, () => ticks++ * 1000)).toBe(true)
    expect(matchFixtures(again, day.channels, programmesOf, NOW)).toEqual(expected)
  })
})
