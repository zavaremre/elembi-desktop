import { describe, expect, it } from 'vitest'

import type { Channel, Match } from '../shared/types'
import type { FeedFixture } from './fixtureFeed'
import { checkGuideMatches, matchFixtures, type GuideMatch } from './matchFixtures'
import { besideOfficial, channelKey, officialGuide, officialMatches, parseFeedSchedule, type ScheduleEntry } from './officialSchedule'

/* Ported from the mobile app's officialSchedule.test.ts, so both apps list the same games the same way. */

type PanelChannel = Pick<Channel, 'id' | 'name' | 'logo' | 'group' | 'epgId' | 'country'>

const at = (hour: number, minute = 0): number => Date.UTC(2026, 11, 11, hour, minute)
const channel = (id: number, name: string, group = 'Spor', epgId: string | null = null, country: string | null = 'TR'): PanelChannel => ({
  id,
  name,
  logo: null,
  group,
  epgId,
  country
})

describe('channelKey', () => {
  it('meets a broadcaster’s and a panel’s spelling of a channel', () => {
    const bein = ['beIN SPORTS 1', 'TR: beIN SPORTS 1 ᴴᴰ', 'BEIN SPORT 1 FHD', 'TR | beIN Sports']
    expect(new Set(bein.map(channelKey))).toEqual(new Set(['beinspor']))
    expect(channelKey('beIN SPORTS 2')).not.toBe(channelKey('beIN SPORTS 1'))
    expect(channelKey('TV8,5')).toBe(channelKey('TR: TV 8.5 HD'))
    expect(channelKey('TRT Spor Yildiz')).toBe(channelKey('TRT SPOR YILDIZ ᴴᴰ'))
    expect(channelKey('S Sport')).toBe(channelKey('TR: S SPORT 1 FHD'))
  })

  it('knows every beIN SPORTS channel a panel lists, and keeps them apart', () => {
    // 2026-12-12, one panel's names: beIN SPORTS 1-5, MAX 1-2 and HABER, some as "FULL" copies.
    expect(channelKey('BEIN SPORTS 1 FULL')).toBe(channelKey('beIN SPORTS 1'))
    expect(channelKey('BEIN SPORTS 2 FULL')).toBe(channelKey('beIN SPORTS 2'))
    expect(channelKey('beIN SPORTS 5 HD')).toBe(channelKey('beIN SPORTS 5'))
    expect(channelKey('beIN SPORTS MAX 1 FHD')).toBe(channelKey('beIN SPORTS MAX 1'))
    const all = [
      'beIN SPORTS 1',
      'beIN SPORTS 2',
      'beIN SPORTS 3',
      'beIN SPORTS 4',
      'beIN SPORTS 5',
      'beIN SPORTS MAX 1',
      'beIN SPORTS MAX 2',
      'beIN SPORTS HABER'
    ]
    expect(new Set(all.map(channelKey)).size).toBe(all.length)
  })

  it('tells S Sport Plus from S Sport, and knows Spor Smart by both its names', () => {
    expect(channelKey('S SPORT+')).toBe(channelKey('TR: S Sport Plus HD'))
    expect(channelKey('S SPORT+')).not.toBe(channelKey('S SPORT'))
    expect(channelKey('SMART SPOR')).toBe(channelKey('TR: SPOR SMART HD'))
  })
})

describe('the official listings', () => {
  const entry = (name: string, title: string, start: number, description = ''): ScheduleEntry => ({
    channel: name,
    start,
    stop: start + 2 * 3600_000,
    title,
    description
  })

  it('reads the feed answer’s listings and skips what is not shaped as expected', () => {
    const body = {
      schedule: [
        entry('beIN SPORTS 1', 'Çorum FK - Amedspor', at(17)),
        { channel: 'x', title: 'y', start: 2, stop: 1 },
        { title: 'no channel', start: 1, stop: 2 }
      ]
    }
    expect(parseFeedSchedule(body)).toEqual([entry('beIN SPORTS 1', 'Çorum FK - Amedspor', at(17))])
    expect(parseFeedSchedule({ fixtures: [] })).toEqual([])
  })

  it('places a fixture on the channel the broadcaster names, though the panel’s guide is silent', () => {
    // 2026-12-11: Digiturk's beIN SPORTS 1 at 20:00, a panel whose guide had nothing of it.
    const schedule = [
      entry('beIN SPORTS 1', 'SUPER LIG (26-27) 15. HAFTA CORUM FK - AMEDSPOR - CANLI', at(17), 'A. Çorum FK - Amed SF'),
      entry('TRT SPOR', 'Antalyaspor - Manisa', at(17))
    ]
    const panel = [
      channel(7, 'beIN SPORTS 1', 'Spor', 'bein1.tr'),
      channel(8, 'BEIN SPORTS 2 FHD'),
      channel(9, 'TRT SPOR'),
      channel(10, 'Bilgi Ekranı beIN SPORTS 1')
    ]
    const official = officialGuide(schedule, panel)
    expect(official.channels.map((named) => named.id)).toEqual([7, 9])
    const fixture: FeedFixture = {
      id: 'apisports:football:1584494',
      sport: 'football',
      home: ['Çorum FK'],
      away: ['Amed'],
      homeLogo: null,
      awayLogo: null,
      start: at(17),
      state: 'pre',
      clock: null,
      score: null,
      league: null
    }
    const [match] = matchFixtures([fixture], official.channels, (id) => official.programmes.get(id) ?? [], at(17, 20))
    expect(match).toMatchObject({ channelId: 7, home: 'Çorum FK', away: 'Amed', live: true })
  })

  it('leaves another country’s channel of the same name alone', () => {
    // The catalogue stores "AR: beIN SPORTS 1" as "beIN SPORTS 1" with its country beside it.
    const panel = [
      channel(1, 'beIN SPORTS 1', 'Sports', null, 'AR'),
      channel(2, 'beIN SPORTS 1', 'Sports', null, 'FR'),
      channel(3, 'beIN SPORTS 1', 'Spor', null, 'TR'),
      channel(4, 'beIN SPORTS 1', 'Spor', null, null)
    ]
    const official = officialGuide([entry('beIN SPORTS 1', 'Göztepe - Kocaelispor', at(17))], panel)
    expect(official.channels.map((named) => named.id)).toEqual([3, 4])
  })
})

describe('the games a list names a channel for', () => {
  const two = 2 * 3600_000
  const game = (name: string, home: string, away: string, start: number, more: Partial<ScheduleEntry> = {}): ScheduleEntry => ({
    channel: name,
    start,
    stop: start + two,
    title: `${home} - ${away}`,
    description: 'Lig',
    live: true,
    home,
    away,
    sport: 'football',
    ...more
  })
  const fixture = (id: string, home: string, away: string, start: number, sport: FeedFixture['sport'] = 'football'): FeedFixture => ({
    id: `apisports:${sport}:${id}`,
    sport,
    home: [home],
    away: [away],
    homeLogo: null,
    awayLogo: null,
    start,
    state: 'pre',
    clock: null,
    score: null,
    league: null
  })
  const panel = [
    channel(1, 'beIN SPORTS 3 HD', 'Spor', 'bein3.tr'),
    channel(2, 'beIN SPORTS 3 FHD'),
    channel(3, 'S SPORT PLUS'),
    channel(4, 'HT SPOR'),
    channel(5, 'ATV HD', 'Ulusal')
  ]
  /** The page's own steps (xtream.ts workOutMatches): the feed's fixtures placed, then the listings checked against them. */
  const matchesOf = (schedule: ScheduleEntry[], fixtures: FeedFixture[], now: number, guide: GuideMatch[] = []): Match[] => {
    const official = officialGuide(schedule, panel)
    const fromFeed = matchFixtures(fixtures, official.channels, (id) => official.programmes.get(id) ?? [], now)
    const listed = officialMatches(official, now, now + 30 * 3600_000)
    return [...fromFeed, ...checkGuideMatches([...besideOfficial(guide, listed), ...listed], fixtures, fromFeed, now)]
  }

  it('reads a listed game with its sides and sport, and an entry without sides as a programme', () => {
    const listed = game('BEIN SPORTS 3', 'Man. City', 'Chelsea', at(17, 30))
    const body = { schedule: [listed, { ...listed, home: undefined }, { ...listed, sport: 'chess' }] }
    const [first, second, third] = parseFeedSchedule(body)
    expect(first).toEqual(listed)
    expect(second).toEqual({ ...listed, live: undefined, home: undefined, away: undefined, sport: undefined })
    expect(third?.sport).toBeUndefined()
    expect(third?.live).toBe(true)
  })

  it('lists a game no feed has, live from its kick-off, on the sharpest channel of that name', () => {
    // 2026-12-12: "M'gladbach - E. Frankfurt" reads as no match title, and the feed had another day's games.
    const schedule = [game('S SPORT+', "M'gladbach", 'E. Frankfurt', at(17, 30), { description: 'Almanya Bundesliga' })]
    const feed = [fixture('1', 'Galatasaray', 'Fenerbahce', at(16))]
    const [before] = matchesOf(schedule, feed, at(12))
    expect(before).toMatchObject({
      channelId: 3,
      home: "M'gladbach",
      away: 'E. Frankfurt',
      league: 'Almanya Bundesliga',
      sport: 'football',
      start: at(17, 30),
      live: false,
      tag: 'scheduled'
    })
    const [during] = matchesOf(schedule, feed, at(18))
    expect(during).toMatchObject({ live: true, tag: 'live', clock: { minute: 30, added: false } })
    const sharp = matchesOf([game('BEIN SPORTS 3', 'Brest', 'Troyes', at(19, 45))], feed, at(12))
    expect(sharp).toHaveLength(1)
    expect(sharp[0]).toMatchObject({ channelId: 2, alternatives: [{ channelId: 1, channelName: 'beIN SPORTS 3 HD' }] })
  })

  it('shows a game the feed has once, under the feed’s names', () => {
    const schedule = [game('BEIN SPORTS 3', 'Man. City', 'Chelsea', at(17, 30))]
    const feed = [fixture('2', 'Manchester City', 'Chelsea', at(17, 30))]
    const matches = matchesOf(schedule, feed, at(18))
    expect(matches).toHaveLength(1)
    expect(matches[0]).toMatchObject({ home: 'Manchester City', away: 'Chelsea', verified: true, live: true })
  })

  it('knows a bookmaker’s short names for the feed’s sides at the same kick-off', () => {
    // 2026-12-12: "man" is a club's word elsewhere and "frankfurt" three clubs', so neither names a side alone.
    const schedule = [
      game('BEIN SPORTS 3', 'Man. City', 'Chelsea', at(17, 30)),
      game('S SPORT+', "M'gladbach", 'E. Frankfurt', at(17, 30)),
      game('BEIN SPORTS 3', 'Dep. La Coruna', 'Ath Bilbao', at(20))
    ]
    const feed = [
      fixture('10', 'Manchester City', 'Chelsea', at(17, 30)),
      fixture('11', 'Borussia Mönchengladbach', 'Eintracht Frankfurt', at(17, 30)),
      fixture('12', 'Deportivo La Coruna', 'Athletic Club', at(20)),
      fixture('13', 'Man O War', 'Berekum Chelsea', at(9)),
      fixture('14', 'FSV Frankfurt', 'Bilbao Athletic', at(9)),
      fixture('15', 'Viktoria Frankfurt', 'Kickers Offenbach', at(9))
    ]
    const matches = matchesOf(schedule, feed, at(12))
    expect(matches.map((match) => `${match.home}|${match.away}|${match.verified}`).sort()).toEqual([
      'Borussia Mönchengladbach|Eintracht Frankfurt|true',
      'Deportivo La Coruna|Athletic Club|true',
      'Manchester City|Chelsea|true'
    ])
  })

  it('takes the feed’s names for a listed game the feed has at another hour, and keeps the list’s hour', () => {
    const schedule = [game('S SPORT+', 'AL Nassr', 'AL Shabab (Sar)', at(16))]
    const feed = [fixture('20', 'Al-Nassr', 'Al Shabab', at(17, 30))]
    const matches = matchesOf(schedule, feed, at(12))
    expect(matches).toHaveLength(1)
    expect(matches[0]).toMatchObject({ home: 'Al-Nassr', away: 'Al Shabab', start: at(16), tag: 'scheduled' })
  })

  it('keeps a listed game its own though the feed has a side of it in another game', () => {
    // The women's basketball side of a club whose football team plays at the same hour.
    const schedule = [
      game('HT SPOR', 'Nesibe Aydın (K)', 'Beşiktaş (K)', at(11), { sport: 'basketball', description: 'Türkiye Kadınlar Süper Lig' })
    ]
    const feed = [fixture('3', 'Besiktas', 'Goztepe', at(11)), fixture('4', 'Besiktas', 'Bursaspor', at(15), 'basketball')]
    const matches = matchesOf(schedule, feed, at(11, 20))
    expect(matches).toHaveLength(1)
    expect(matches[0]).toMatchObject({ channelId: 4, sport: 'basketball', home: 'Nesibe Aydın (K)', live: true, clock: null })
  })

  it('reads a channel’s own listing like a guide, on a general channel too', () => {
    const own: ScheduleEntry = {
      channel: 'ATV',
      start: at(17),
      stop: at(19),
      title: 'Türkiye Kupası: Sivasspor - Rizespor',
      description: ''
    }
    const matches = matchesOf([own], [fixture('5', 'Galatasaray', 'Fenerbahce', at(16))], at(12))
    expect(matches).toHaveLength(1)
    expect(matches[0]).toMatchObject({ channelId: 5, home: 'Sivasspor', away: 'Rizespor', sport: 'football' })
  })

  it('leaves the panel guide’s row out where a listing has the channel’s slot', () => {
    const guide = (home: string, away: string, start: number): GuideMatch => ({
      known: true,
      kind: { women: false, youth: false, reserve: false },
      marked: false,
      match: {
        channelId: 1,
        channelName: 'beIN SPORTS 3 HD',
        channelLogo: null,
        league: 'Ligue 1',
        sport: 'football',
        home,
        away,
        start,
        stop: start + two,
        live: false,
        clock: null,
        tag: 'scheduled'
      }
    })
    const schedule = [game('BEIN SPORTS 3', 'Brest', 'Troyes', at(19, 45))]
    const stale = [guide('Stade Brestois', 'ESTAC', at(19, 30)), guide('Liverpool', 'Leeds', at(15))]
    const matches = matchesOf(schedule, [], at(12), stale)
    expect(matches.map((match) => `${match.home}|${match.channelId}`)).toEqual(['Liverpool|1', 'Brest|2'])
  })
})
