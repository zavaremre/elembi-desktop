import { describe, expect, it } from 'vitest'
import type { Channel, EpgEntry, Match, Sport } from '../shared/types'
import { type FeedFixture, parseFeedFixtures, sportsFeedUrl } from './fixtureFeed'
import { checkGuideMatches, feedMinute, foldName, matchFixtures, teamWords } from './matchFixtures'

/* Ported from the mobile app's matchFixtures.test.ts, so both apps place the same games the same way. */

const at = (hour: number, minute = 0): number => Date.UTC(2026, 11, 10, hour, minute)

const fixture = (home: string[], away: string[], start: number, state: FeedFixture['state'] = 'pre'): FeedFixture => ({
  id: `espn:${home[0]}`,
  sport: 'football',
  home,
  away,
  homeLogo: null,
  awayLogo: null,
  start,
  state,
  clock: state === 'in' ? "67'" : null,
  score: state === 'in' ? { home: '1', away: '0' } : null,
  league: null
})

const programme = (title: string, start: number, description = ''): EpgEntry => ({
  title,
  description,
  start,
  stop: start + 2 * 3600_000
})

const channel = (id: number, name: string, epgId: string): Channel => ({
  id,
  num: id,
  name,
  logo: null,
  group: 'Spor',
  epgId,
  country: null,
  url: '',
  archive: false
})

describe('team names', () => {
  it('folds Turkish letters and accents', () => {
    expect(foldName('İstanbul Başakşehir')).toBe('istanbul basaksehir')
    expect(foldName('Atlético Madrid')).toBe('atletico madrid')
  })

  it('keeps distinctive words and adds the Turkish names of places', () => {
    expect([...teamWords(['Manchester City'])]).toEqual(['manchester'])
    expect(teamWords(['Bayern Munich']).has('munih')).toBe(true)
  })
})

describe('matchFixtures', () => {
  const channels = [
    channel(1, 'TR: beIN SPORTS 2 ᴴᴰ', 'bein2'),
    channel(2, 'TR: beIN SPORTS 2 FHD', 'bein2fhd'),
    channel(3, 'TR: beIN SPORTS 1 ᴴᴰ', 'bein1')
  ]
  const guide: Record<string, EpgEntry[]> = {
    bein2: [programme('UEFA Avrupa Ligi: Hoffenheim - Anderlecht', at(19, 30))],
    bein2fhd: [programme('UEFA Avrupa Ligi: Hoffenheim - Anderlecht', at(19, 30))],
    bein1: [programme('Bayern Münih - Arsenal CANLI', at(19, 45))]
  }
  const of = (id: string): EpgEntry[] => guide[id] ?? []

  it('finds a fixture by the guide naming both teams, on the sharpest channel', () => {
    const [match] = matchFixtures([fixture(['TSG Hoffenheim', 'Hoffenheim'], ['Anderlecht'], at(19, 45))], channels, of)
    expect(match?.channelId).toBe(2)
    expect(match?.verified).toBe(true)
  })

  it('matches English names to Turkish ones and takes the live minute and score from the feed', () => {
    const [match] = matchFixtures([fixture(['Bayern Munich'], ['Arsenal'], at(19, 45), 'in')], channels, of)
    expect(match).toMatchObject({ channelId: 3, live: true, tag: 'live', minute: 67 })
    expect(match?.score).toEqual({ home: '1', away: '0' })
  })

  it('finds a big game on a general channel, not only on sport ones', () => {
    const trt = [{ ...channel(5, 'TR: TRT 1 ᴴᴰ', 'trt1'), group: 'Ulusal' }]
    const national = { trt1: [programme('Türkiye - İspanya', at(18, 45))] }
    const [match] = matchFixtures([fixture(['Turkey'], ['Spain'], at(19))], trt, (id) => national[id as 'trt1'] ?? [])
    expect(match?.channelId).toBe(5)
  })

  it('places a fixture by one side when the guide names the other in Turkish or not at all', () => {
    const exxen = [channel(4, 'EXXEN SPOR 1', 'exxen')]
    const conference = { exxen: [programme('UEFA Konferans Ligi: Kopenhag - Lugano', at(17, 45))] }
    const [match] = matchFixtures(
      [fixture(['F.C. København', 'København'], ['FC Lugano', 'Lugano'], at(17, 45))],
      exxen,
      (id) => conference[id as 'exxen'] ?? []
    )
    expect(match?.channelId).toBe(4)
    const trabzon = { exxen: [programme('UEFA Konferans Ligi', at(17, 45), 'Jablonec - Trabzonspor')] }
    expect(
      matchFixtures([fixture(['Jablonec'], ['Trabzonspor'], at(17, 45))], exxen, (id) => trabzon[id as 'exxen'] ?? [])
    ).toHaveLength(1)
  })

  it('does not place a fixture by one side named in a programme that is no match', () => {
    const news = { bein1: [programme('Sabah Haberleri', at(9))] }
    expect(matchFixtures([fixture(['Sabah FA'], ['Kuala Lumpur FA'], at(9))], channels, (id) => news[id as 'bein1'] ?? [])).toEqual([])
  })

  it('does not place a fixture by a word many clubs share', () => {
    const salzburg = { bein1: [programme('Red Bull Salzburg - Sparta Prag', at(19, 45))] }
    expect(
      matchFixtures([fixture(['Red Star Belgrade', 'Red Star'], ['Iberia 1999'], at(19, 45))], channels, (id) => salzburg[id as 'bein1'] ?? [])
    ).toEqual([])
  })

  it('leaves out a fixture no channel shows, and one already over', () => {
    expect(matchFixtures([fixture(['Juventus'], ['Ajax'], at(19, 45))], channels, of)).toEqual([])
    expect(matchFixtures([fixture(['Bayern Munich'], ['Arsenal'], at(19, 45), 'post')], channels, of)).toEqual([])
  })
})

describe('checkGuideMatches', () => {
  const guideMatch = (home: string, away: string, start: number, sport: Sport = 'football'): Match => ({
    channelId: 9,
    channelName: 'TIVIBU SPOR 1',
    channelLogo: null,
    league: 'Spor',
    sport,
    home,
    away,
    start,
    stop: start + 2 * 3600_000,
    live: true,
    minute: 10,
    tag: 'live'
  })
  const known = (match: Match): { match: Match; known: boolean } => ({ match, known: true })
  const unknown = (match: Match): { match: Match; known: boolean } => ({ match, known: false })

  it('takes a team that plays at another time that day for a replay', () => {
    const feed = [fixture(['RB Salzburg', 'Salzburg'], ['Sparta Prague'], at(20))]
    const [checked] = checkGuideMatches([known(guideMatch('Altach', 'Salzburg', at(11, 45)))], feed, [])
    expect(checked).toMatchObject({ live: false, minute: null, tag: 'replay' })
  })

  it('does not mistake one sport for another, and keeps what the feed does not know', () => {
    const feed = [fixture(['Fenerbahce'], ['Galatasaray'], at(17))]
    const basketball = guideMatch('Fenerbahçe', 'Anadolu Efes', at(20), 'basketball')
    const lowerLeague = guideMatch('Ümraniyespor', 'Boluspor', at(12, 30))
    expect(checkGuideMatches([known(basketball), known(lowerLeague)], feed, [])).toEqual([basketball, lowerLeague])
  })

  it('gives a guide match the feed could not place its sport, score and logos', () => {
    const feed = [{ ...fixture(['Sesi Bauru W'], ['Vakifbank W'], at(20), 'in'), sport: 'volleyball' as const }]
    const [checked] = checkGuideMatches([unknown(guideMatch('Vakıfbank', 'Volei Bauru', at(20), 'other'))], feed, [])
    expect(checked).toMatchObject({ sport: 'volleyball', score: { home: '1', away: '0' }, verified: true })
  })

  it('leaves out a guide entry of no known sport the football feed does not know', () => {
    const feed = [fixture(['Bayern Munich'], ['Arsenal'], at(19, 45))]
    const show = guideMatch('Vicky Chakalaka', 'From Stage to Track', at(18, 45), 'other')
    expect(checkGuideMatches([unknown(show)], feed, [])).toEqual([])
    expect(checkGuideMatches([unknown(show)], [], [])).toEqual([show])
  })

  it('keeps a darts game the guide named, though the feed does not know it', () => {
    const feed = [fixture(['Bayern Munich'], ['Arsenal'], at(19, 45))]
    const darts = guideMatch('Littler', 'Humphries', at(21), 'other')
    expect(checkGuideMatches([known(darts)], feed, [])).toEqual([darts])
  })

  it('drops the guide copy of a game the feed placed on a channel', () => {
    const feed = [fixture(['Bayern Munich'], ['Arsenal'], at(19, 45))]
    const placed = [{ ...guideMatch('Bayern Munich', 'Arsenal', at(19, 45)), verified: true }]
    expect(checkGuideMatches([known(guideMatch('Bayern Münih', 'Arsenal', at(19, 45)))], feed, placed)).toEqual([])
  })
})

describe('feedMinute', () => {
  it('reads the minute, and none at half-time', () => {
    expect(feedMinute("67'")).toBe(67)
    expect(feedMinute("45'+2'")).toBe(45)
    expect(feedMinute('HT')).toBeNull()
    expect(feedMinute(null)).toBeNull()
  })
})

describe('the sports feed', () => {
  it('asks for the day in Turkish time', () => {
    expect(sportsFeedUrl(Date.UTC(2026, 11, 10, 22, 30))).toMatch(/fixtures\?date=2026-12-11$/)
  })

  it('reads the Worker answer and skips what is not shaped as expected', () => {
    const body = {
      readAt: 1,
      fixtures: [
        {
          id: 'apisports:basketball:1',
          sport: 'basketball',
          home: ['Fenerbahce'],
          away: ['Anadolu Efes'],
          homeLogo: 'https://cdn.example/fb.png',
          awayLogo: 'http://cdn.example/efes.png',
          start: Date.UTC(2026, 11, 10, 17, 45),
          state: 'in',
          clock: 'Q3 05',
          score: { home: '61', away: '58' },
          league: 'Euroleague'
        },
        { id: 'broken', sport: 'basketball', home: [], away: ['x'], start: 1, state: 'pre' },
        { id: 'curling', sport: 'curling', home: ['a'], away: ['b'], start: 1, state: 'pre' }
      ]
    }
    expect(parseFeedFixtures(body)).toEqual([
      {
        id: 'apisports:basketball:1',
        sport: 'basketball',
        home: ['Fenerbahce'],
        away: ['Anadolu Efes'],
        homeLogo: 'https://cdn.example/fb.png',
        awayLogo: null,
        start: Date.UTC(2026, 11, 10, 17, 45),
        state: 'in',
        clock: 'Q3 05',
        score: { home: '61', away: '58' },
        league: 'Euroleague'
      }
    ])
  })

  it('reads nothing out of an answer that is not the Worker’s', () => {
    expect(parseFeedFixtures(null)).toEqual([])
    expect(parseFeedFixtures({ fixtures: 'none' })).toEqual([])
  })
})
