import { describe, expect, it } from 'vitest'

import type { Channel, Match } from '../shared/types'
import type { FeedFixture } from './fixtureFeed'
import { parseFixture } from './fixtures'
import { checkGuideMatches, matchFixtures, type GuideMatch } from './matchFixtures'
import {
  besideOfficial,
  broadcasterOf,
  channelCountry,
  channelKey,
  joinSchedules,
  officialGuide,
  officialMatches,
  parseFeedSchedule,
  type ScheduleEntry
} from './officialSchedule'
import { markReruns, mergeSameGames } from './sportDay'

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
    expect(new Set(bein.map((name) => channelKey(name)))).toEqual(new Set(['beinspor']))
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
    expect(new Set(all.map((name) => channelKey(name))).size).toBe(all.length)
  })

  it('tells S Sport Plus from S Sport, and knows Spor Smart by both its names', () => {
    expect(channelKey('S SPORT+')).toBe(channelKey('TR: S Sport Plus HD'))
    expect(channelKey('S SPORT+')).not.toBe(channelKey('S SPORT'))
    expect(channelKey('SMART SPOR')).toBe(channelKey('TR: SPOR SMART HD'))
  })

  it('keeps a first channel’s 1 in the exact key, and changes nothing else of the name', () => {
    const exact = (name: string): string => channelKey(name, null, true)
    expect(exact('Tivibu Spor 1')).not.toBe(exact('Tivibu Spor'))
    expect(exact('TR: TIVIBU SPOR 1 FHD')).toBe(exact('Tivibu Spor 1'))
    expect(exact('BEIN SPORTS 1 FULL')).not.toBe(exact('TR | beIN Sports'))
    for (const name of ['Tivibu Spor', 'beIN SPORTS 2', 'S SPORT+', 'TV8,5', 'STAR TV', 'UK: Sky Sports Main Event'])
      expect(exact(name)).toBe(channelKey(name))
  })
})

describe('broadcasterOf', () => {
  it('is one for a broadcaster’s channels, and another country’s its own', () => {
    expect(new Set(['Kuzey Sports 1', 'KUZEY SPORTS 3 HD', 'Kuzey Spor Max', 'Kuzey 2'].map((name) => broadcasterOf(name)))).toEqual(new Set(['kuzey']))
    expect(broadcasterOf('Poyraz Spor')).not.toBe(broadcasterOf('Kuzey Sports 1'))
    expect(broadcasterOf('Kuzey Sports 1', 'PT')).not.toBe(broadcasterOf('Kuzey Sports 1'))
    expect(broadcasterOf('Kuzey Sports 1', 'PT')).toBe(broadcasterOf('Kuzey Sports 2', 'PT'))
  })

  it('leaves a name that opens with the sport, or holds two letters and a number, whole', () => {
    expect(broadcasterOf('Spor Lodos')).toBe(channelKey('Spor Lodos'))
    expect(broadcasterOf('KV 85')).not.toBe(broadcasterOf('KV 4'))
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

  /** The titles each panel channel takes from the listings, by its id. */
  const titlesOn = (schedule: ScheduleEntry[], panel: PanelChannel[]): Record<number, string[]> => {
    const official = officialGuide(schedule, panel)
    return Object.fromEntries(
      official.channels.map((named) => [named.id, (official.programmes.get(named.epgId ?? '') ?? []).map((programme) => programme.title)])
    )
  }

  it('keeps a channel and its numbered first channel apart where the schedule lists both', () => {
    // 2026-12-24: "Tivibu Spor" and "Tivibu Spor 1" are two channels, and each carried the other's listings.
    const schedule = [entry('Tivibu Spor', 'Sturm Graz - WSG Tirol', at(12)), entry('Tivibu Spor 1', 'Altach - Salzburg', at(12))]
    const panel = [channel(1, 'TIVIBU SPOR HD'), channel(2, 'Tivibu Spor 1'), channel(3, 'TR: TIVIBU SPOR 1 FHD'), channel(4, 'Tivibu Spor 2')]
    expect(titlesOn(schedule, panel)).toEqual({ 1: ['Sturm Graz - WSG Tirol'], 2: ['Altach - Salzburg'], 3: ['Altach - Salzburg'] })
    expect(officialGuide(schedule, panel).apart).toEqual(new Set([channelKey('Tivibu Spor')]))
  })

  it('still knows a first channel by its bare name where the schedule lists one of the two', () => {
    const first = [entry('beIN SPORTS 1', 'Göztepe - Kocaelispor', at(17)), entry('beIN SPORTS 2', 'Brest - Troyes', at(17))]
    const panel = [channel(1, 'BEIN SPORTS'), channel(2, 'TR: beIN SPORTS 1 ᴴᴰ'), channel(3, 'BEIN SPORTS 2 FHD')]
    expect(titlesOn(first, panel)).toEqual({ 1: ['Göztepe - Kocaelispor'], 2: ['Göztepe - Kocaelispor'], 3: ['Brest - Troyes'] })
    expect(officialGuide(first, panel).apart).toEqual(new Set())
    // The other way round: a list that calls the first channel by its bare name.
    expect(titlesOn([entry('beIN SPORTS', 'Göztepe - Kocaelispor', at(17))], [channel(1, 'BEIN SPORTS 1 FULL')])).toEqual({
      1: ['Göztepe - Kocaelispor']
    })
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
    expect(during).toMatchObject({ live: true, tag: 'live', clock: null })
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

  it('reads a listing the sports feed marks as a replay as one, saying when its game aired', () => {
    // 2026-12-19: beIN SPORTS 3 showed Amedspor - Göztepe again at 09:46, the game was the evening before.
    const body = {
      schedule: [
        { channel: 'beIN SPORTS 3', start: at(6, 46), stop: at(8, 30), title: 'Amedspor - Göztepe', description: '', replay: true },
        // A live game is never a replay, whatever the field says.
        { ...game('beIN SPORTS 3', 'Galatasaray', 'Alanyaspor', at(16)), replay: true }
      ]
    }
    const schedule = parseFeedSchedule(body)
    expect(schedule[0]?.replay).toBe(true)
    expect(schedule[1]?.replay).toBeUndefined()
    const played = { ...fixture('9', 'Amed', 'Göztepe', at(17) - 24 * 3600_000), state: 'post' as const }
    const matches = matchesOf([schedule[0] as ScheduleEntry], [played], at(7))
    expect(matches).toHaveLength(1)
    expect(matches[0]).toMatchObject({ tag: 'replay', live: false, airedAt: played.start })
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

describe('a broadcaster’s own replays of games no fixture fits', () => {
  /* 2026-12-22: last weekend's games are in no list from yesterday to tomorrow, and their listings say neither sport nor league. */
  const DAY_MS = 24 * 3600_000
  const panel = [channel(1, 'Kuzey Sports 1'), channel(2, 'Kuzey Sports 2'), channel(3, 'Poyraz Spor'), channel(4, 'Lodos', 'Ulusal')]
  const shown = (name: string, sides: string, start: number, replay = false): ScheduleEntry => ({
    channel: name,
    start,
    stop: start + 2 * 3600_000,
    title: sides,
    description: '',
    ...(replay ? { replay } : {})
  })
  const played = (id: string, sport: FeedFixture['sport'], home: string, away: string): FeedFixture => ({
    id: `apisports:${sport}:${id}`,
    sport,
    home: [home],
    away: [away],
    homeLogo: null,
    awayLogo: null,
    start: at(20) + DAY_MS,
    state: 'pre',
    clock: null,
    score: null,
    league: null
  })
  const elsewhere = played('1', 'football', 'Çamlıdere', 'Yeşilköprü')
  const now = at(9)
  const listedOf = (schedule: ScheduleEntry[], fixtures: FeedFixture[] = [elsewhere]): Match[] => {
    const official = officialGuide(schedule, panel)
    return checkGuideMatches(officialMatches(official, now, now + 30 * 3600_000), fixtures, [], now)
  }
  /** The page's own steps after the check (xtream.ts workOutMatches). */
  const dayOf = (schedule: ScheduleEntry[], fixtures?: FeedFixture[]): Match[] => mergeSameGames(markReruns(listedOf(schedule, fixtures)))
  const sides = 'Akçaova - Taşlıhan'

  it('keeps a marked one as a replay of no sport, never on air, though its slot runs', () => {
    const [match, ...more] = dayOf([shown('Kuzey Sports 1', sides, at(8), true)])
    expect(more).toEqual([])
    expect(match).toMatchObject({ home: 'Akçaova', away: 'Taşlıhan', tag: 'replay', live: false, sport: 'other' })
    expect(match).not.toHaveProperty('airedAt')
  })

  it('takes the sport the listing says over what its competition’s name reads as', () => {
    // 2026-12-22: a "Liga Portuguesa de Basquetebol" game carried the football icon.
    const schedule = parseFeedSchedule({
      schedule: [
        { ...shown('Kuzey Sports 1', sides, at(12), true), description: 'Kuzey Ligi', sport: 'basketball' },
        { ...shown('Poyraz Spor', 'Çınarlı - Pınarbaşı', at(12), true), sport: 'chess' }
      ]
    })
    expect(schedule.map((entry) => entry.sport)).toEqual(['basketball', undefined])
    expect(dayOf(schedule).map(({ tag, sport }) => ({ tag, sport }))).toEqual([
      { tag: 'replay', sport: 'basketball' },
      { tag: 'replay', sport: 'other' }
    ])
  })

  it('takes the sport the feed knows both sides by', () => {
    const sportWith = (...fixtures: FeedFixture[]): string | undefined =>
      dayOf([shown('Kuzey Sports 1', sides, at(12), true)], [elsewhere, ...fixtures])[0]?.sport
    expect(sportWith(played('2', 'football', 'Akçaova', 'Çınarlı'), played('3', 'football', 'Pınarbaşı', 'Taşlıhan'))).toBe('football')
    expect(sportWith(played('2', 'volleyball', 'Akçaova', 'Çınarlı'), played('3', 'volleyball', 'Pınarbaşı', 'Taşlıhan'))).toBe('volleyball')
    // A club of many sports beside one of football alone.
    expect(
      sportWith(
        played('2', 'football', 'Akçaova', 'Çınarlı'),
        played('3', 'football', 'Pınarbaşı', 'Taşlıhan'),
        played('4', 'basketball', 'Taşlıhan', 'Gümüşdere')
      )
    ).toBe('football')
  })

  it('names no sport where one side alone is known, or a club’s other team could be the one known', () => {
    const sportWith = (...fixtures: FeedFixture[]): string | undefined =>
      dayOf([shown('Kuzey Sports 1', sides, at(12), true)], [elsewhere, ...fixtures])[0]?.sport
    expect(sportWith(played('2', 'football', 'Akçaova', 'Çınarlı'))).toBe('other')
    expect(sportWith(played('2', 'basketball', 'Akçaova', 'Çınarlı'), played('3', 'football', 'Pınarbaşı', 'Taşlıhan'))).toBe('other')
    // Two towns known by their volleyball teams, one by its handball team too: the game shown may be their football.
    expect(
      sportWith(
        played('2', 'volleyball', 'Akçaova', 'Çınarlı'),
        played('3', 'volleyball', 'Pınarbaşı', 'Taşlıhan'),
        played('4', 'handball', 'Taşlıhan', 'Gümüşdere')
      )
    ).toBe('other')
  })

  it('keeps an unmarked one as a replay too, with or without another showing that is marked', () => {
    expect(dayOf([shown('Kuzey Sports 1', sides, at(12))])).toMatchObject([
      { home: 'Akçaova', away: 'Taşlıhan', tag: 'replay', live: false, sport: 'other' }
    ])

    const both = dayOf([shown('Kuzey Sports 1', sides, at(12)), shown('Kuzey Sports 2', 'Taşlıhan - Akçaova', at(20), true)])
    expect(both.map(({ channelId, tag, live }) => ({ channelId, tag, live }))).toEqual([
      { channelId: 1, tag: 'replay', live: false },
      { channelId: 2, tag: 'replay', live: false }
    ])
    // Neither showing is the game itself, so neither says when it aired.
    expect(both.every((match) => match.airedAt === undefined)).toBe(true)
  })

  it('vouches for no show: a title without the mark that only looks like a match stays out', () => {
    expect(dayOf([shown('Kuzey Sports 1', 'Vera Lindqvist - From Stage to Track', at(12))])).toEqual([])
    expect(dayOf([{ ...shown('Kuzey Sports 1', 'İkon - Vera Lindqvist', at(12)), description: 'Spor Programi' }])).toEqual([])
    expect(dayOf([shown('Kuzey Sports 1', 'Akçaova - Basın Toplantısı', at(12))])).toEqual([])
  })

  it('does not count a channel’s habit of marking its live games as the mark', () => {
    const live = { ...shown('Kuzey Sports 1', 'Çınarlı - Pınarbaşı CANLI', at(18)) }
    const day = dayOf([live, shown('Kuzey Sports 1', sides, at(12))])
    expect(day.map(({ home, tag }) => ({ home, tag }))).toEqual(
      expect.arrayContaining([
        { home: 'Çınarlı', tag: 'scheduled' },
        { home: 'Akçaova', tag: 'replay' }
      ])
    )
    expect(day).toHaveLength(2)
  })

  it('lists a replay two channels show at one hour once', () => {
    const merged = dayOf([shown('Kuzey Sports 1', sides, at(12), true), shown('Poyraz Spor', sides, at(12, 10), true)])
    expect(merged).toHaveLength(1)
    expect(merged[0]?.alternatives?.map((other) => other.channelId)).toEqual([3])
  })

  it('leaves a panel’s guide out as before, marked or not', () => {
    const [listed] = officialMatches(officialGuide([shown('Kuzey Sports 1', sides, at(12), true)], panel), now, at(23))
    const { broadcaster, ...guide } = listed as GuideMatch
    expect(broadcaster).toBe('kuzey')
    expect(checkGuideMatches([guide], [elsewhere], [], now)).toEqual([])
  })
})

describe('a replay listed with both its sides', () => {
  /*
   * 2026-12-24: of 301 listings the sports feed gave both sides for, 44 were not on the page. The app read from the
   * title again what the feed already knew: a title that reads as no match, or a side that plays live at that hour.
   */
  const DAY_MS = 24 * 3600_000
  const plain = { women: false, youth: false, reserve: false }
  const panel = [channel(1, 'Kuzey Sports 1 HD'), channel(2, 'Kuzey Sports 1 FHD'), channel(3, 'Kuzey Sports 2'), channel(4, 'Poyraz Spor')]
  const replay = (name: string, home: string, away: string, start: number, more: Partial<ScheduleEntry> = {}): ScheduleEntry => ({
    channel: name,
    start,
    stop: start + 2 * 3600_000,
    title: `${home} - ${away}`,
    description: '',
    replay: true,
    home,
    away,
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
  const elsewhere = fixture('0', 'Çamlıdere', 'Yeşilköprü', at(20) + DAY_MS)
  const now = at(9)
  /** The page's own steps (xtream.ts workOutMatches): the feed's fixtures placed, then the listings checked against them. */
  const matchesOf = (schedule: ScheduleEntry[], fixtures: FeedFixture[] = [elsewhere], clock = now): Match[] => {
    const official = officialGuide(schedule, panel)
    const fromFeed = matchFixtures(fixtures, official.channels, (id) => official.programmes.get(id) ?? [], clock)
    return [...fromFeed, ...checkGuideMatches(officialMatches(official, clock, clock + 30 * 3600_000), fixtures, fromFeed, clock)]
  }

  it('keeps the sides the feed gives a replay, both or none', () => {
    const sided = replay('Kuzey Sports 1', 'Akçaova', 'Taşlıhan', at(12))
    const [both, one, named] = parseFeedSchedule({ schedule: [sided, { ...sided, away: ' ' }, { ...sided, sport: 'football' }] })
    expect(both).toEqual(sided)
    expect(one).toEqual({ ...sided, home: undefined, away: undefined })
    expect(named).toEqual({ ...sided, sport: 'football' })
  })

  it('is a match as it stands, on the sharpest channel of that name, though its title reads as none', () => {
    const listing = replay('Kuzey Sports 1', 'Crvena zvezda', 'Trabzonspor', at(12), {
      description: 'Konferans Ligi',
      sport: 'football'
    })
    expect(parseFixture(listing.title)).toBeNull()
    expect(officialMatches(officialGuide([listing], panel), now, at(23))).toEqual([
      {
        known: true,
        kind: plain,
        marked: false,
        listed: true,
        shownAgain: true,
        broadcaster: 'kuzey',
        // No `listed` on the match itself: that says the game itself to markReruns and mergeSameGames.
        match: {
          channelId: 2,
          channelName: 'Kuzey Sports 1 FHD',
          channelLogo: null,
          league: 'Konferans Ligi',
          sport: 'football',
          home: 'Crvena zvezda',
          away: 'Trabzonspor',
          start: at(12),
          stop: at(14),
          live: false,
          clock: null,
          tag: 'replay',
          alternatives: [{ channelId: 1, channelName: 'Kuzey Sports 1 HD' }],
          description: 'Konferans Ligi'
        }
      }
    ])
    expect(matchesOf([listing])).toMatchObject([{ channelId: 2, home: 'Crvena zvezda', away: 'Trabzonspor', tag: 'replay' }])
    // Without its sides the listing is read from its title, as before: no match.
    expect(matchesOf([{ ...listing, home: undefined, away: undefined }])).toEqual([])
  })

  it('names its channel’s category and no sport where the listing says neither', () => {
    const listing = replay('Poyraz Spor', 'SV Werder Bremen', "Borussia M'gladbach", at(12))
    const [found] = officialMatches(officialGuide([listing], panel), now, at(23))
    expect(found).toMatchObject({ known: false, match: { channelId: 4, league: 'Spor', sport: 'other', description: null } })
  })

  it('is read once, never on air, and left out when over or past the day', () => {
    const listing = replay('Kuzey Sports 2', 'Akçaova', 'Taşlıhan', at(12))
    const found = (clock: number, until = clock + 30 * 3600_000): GuideMatch[] =>
      officialMatches(officialGuide([listing], panel), clock, until)
    expect(parseFixture(listing.title)).not.toBeNull()
    expect(found(now)).toHaveLength(1)
    expect(found(at(13)).map(({ match }) => ({ tag: match.tag, live: match.live }))).toEqual([{ tag: 'replay', live: false }])
    expect(found(at(14))).toEqual([])
    expect(found(at(17))).toEqual([])
    expect(found(now, at(11))).toEqual([])
  })

  it('stays on the page while one of its sides plays live at that hour', () => {
    // "Bayer Leverkusen - Besiktas" on another channel during Beşiktaş's cup game was taken for a copy of that game.
    const schedule = [
      replay('Kuzey Sports 2', 'Bayer Leverkusen', 'Besiktas', at(17, 30), { sport: 'football' }),
      { ...replay('Poyraz Spor', 'Beşiktaş', 'Eskişehirspor', at(17), { sport: 'football' }), replay: undefined, live: true }
    ]
    const feed = [fixture('1', 'Beşiktaş', 'Eskişehirspor', at(17))]
    for (const clock of [at(12), at(17, 40)])
      expect(matchesOf(schedule, feed, clock).map(({ channelId, home, away, tag }) => ({ channelId, home, away, tag }))).toEqual([
        { channelId: 4, home: 'Beşiktaş', away: 'Eskişehirspor', tag: clock === at(12) ? 'scheduled' : 'live' },
        { channelId: 3, home: 'Bayer Leverkusen', away: 'Besiktas', tag: 'replay' }
      ])
  })

  it('takes the feed’s names and says when the game aired, where the feed has it played before', () => {
    const listing = replay('Kuzey Sports 2', 'Galatasaray', 'Fenerbahce', at(12))
    const played = (id: string, start: number): FeedFixture => ({ ...fixture(id, 'Galatasaray', 'Fenerbahçe', start), state: 'post' })
    const yesterday = played('2', at(17) - DAY_MS)
    // The last game before the showing, not an older one, nor tonight's.
    const feed = [played('1', at(17) - 2 * DAY_MS), yesterday, fixture('3', 'Fenerbahçe', 'Galatasaray', at(17))]
    expect(matchesOf([listing], feed)).toMatchObject([
      { channelId: 3, home: 'Galatasaray', away: 'Fenerbahçe', sport: 'football', tag: 'replay', live: false, airedAt: yesterday.start }
    ])
  })

  it('keeps its own names, and says no day, where the feed has the two sides only later', () => {
    const tonight = fixture('3', 'Fenerbahçe', 'Galatasaray', at(17))
    const [match, ...more] = matchesOf([replay('Kuzey Sports 2', 'Galatasaray', 'Fenerbahce', at(12))], [tonight])
    expect(more).toEqual([])
    expect(match).toMatchObject({ channelId: 3, home: 'Galatasaray', away: 'Fenerbahce', tag: 'replay', live: false })
    expect(match).not.toHaveProperty('airedAt')
  })

  it('takes the sport the feed knows both sides by where the listing names none', () => {
    const listing = replay('Kuzey Sports 2', 'Akçaova', 'Taşlıhan', at(12))
    const sportWith = (...fixtures: FeedFixture[]): string | undefined => matchesOf([listing], [elsewhere, ...fixtures])[0]?.sport
    const tomorrow = at(20) + DAY_MS
    expect(sportWith()).toBe('other')
    const volleyball = (id: string, home: string, away: string): FeedFixture => fixture(id, home, away, tomorrow, 'volleyball')
    expect(sportWith(volleyball('1', 'Akçaova', 'Çınarlı'), volleyball('2', 'Pınarbaşı', 'Taşlıhan'))).toBe('volleyball')
    expect(matchesOf([{ ...listing, sport: 'basketball' }])[0]?.sport).toBe('basketball')
  })

  it('is a replay beside the broadcaster’s unmarked showing of the same two sides, which is one on its own too', () => {
    const unmarked = { ...replay('Kuzey Sports 1', 'Akçaova', 'Taşlıhan', at(12)), replay: undefined, home: undefined, away: undefined }
    expect(matchesOf([unmarked]).map(({ channelId, tag }) => ({ channelId, tag }))).toEqual([{ channelId: 1, tag: 'replay' }])
    const both = matchesOf([unmarked, replay('Kuzey Sports 2', 'Taşlıhan', 'Akçaova', at(20))])
    // The listed one first (officialMatches), then the one read from its title, on the first channel of its name.
    expect(both.map(({ channelId, tag }) => ({ channelId, tag }))).toEqual([
      { channelId: 3, tag: 'replay' },
      { channelId: 1, tag: 'replay' }
    ])
  })
})

describe('channelKey on every Turkish channel that shows matches', () => {
  const same = (names: string[]) => expect(new Set(names.map((name) => channelKey(name))).size).toBe(1)

  it('meets the panels’ spellings of the national and free sport channels', () => {
    same(['TRT 1', 'TR: TRT 1 HD', 'TRT1 ᴴᴰ'])
    same(['ATV', 'TR: ATV HD', 'ATV ᶠᴴᴰ'])
    same(['A Haber', 'AHABER', 'TR: A HABER HD'])
    same(['TV8', 'TR: TV 8 HD', 'TV8 FHD'])
    same(['TV8,5', 'TV8.5', 'TV 8,5', 'TR: TV 8.5 HD'])
    same(['Kanal D', 'KANAL D HD', 'TR | KANAL D FHD'])
    same(['Star TV', 'STAR', 'TR: STAR TV ᴴᴰ'])
    same(['Show TV', 'SHOW', 'TR: SHOW TV HD'])
    same(['NOW', 'NOW TV', 'TR: NOW HD'])
    same(['A2', 'TR: A2 HD'])
    same(['A Spor', 'A SPOR HD', 'TR: ASPOR FHD'])
    same(['HT Spor', 'HT SPOR HD'])
    same(['FB TV', 'FBTV', 'TR: FB TV HD'])
    same(['BJK TV', 'TR: BJK TV HD'])
    same(['GS TV', 'GSTV HD'])
    same(['Sports TV', 'SPORTS TV HD'])
    same(['TRT SPOR YILDIZ', 'TRT Spor Yıldız', 'TR: TRT SPOR YILDIZ ᴴᴰ'])
    expect(channelKey('ATV')).not.toBe(channelKey('A2'))
    expect(channelKey('TV8')).not.toBe(channelKey('TV8,5'))
    expect(channelKey('TRT SPOR')).not.toBe(channelKey('TRT SPOR YILDIZ'))
  })

  it('meets the pay channels’ numbered copies, a quality word glued to the number too', () => {
    same(['beIN SPORTS 1', 'BEIN SPORTS 1HD', 'BEIN SPORTS 1 FHD'])
    same(['beIN SPORTS 2', 'BEIN SPORTS 2HD', 'TR: beIN SPORTS 2 ⁴ᴷ'])
    same(['beIN SPORTS 5', 'beIN SPORTS 5 HD'])
    same(['beIN SPORTS MAX 2', 'beIN SPORTS MAX 2 FHD'])
    same(['tabii Spor', 'TABii SPOR 1', 'Tabii Spor HD'])
    same(['TABii SPOR 2', 'tabii spor 2 HD'])
    same(['S Sport 2', 'S SPORT 2 FHD'])
    same(['TIVIBU SPOR', 'TIVIBU SPOR 1', 'Tivibu Spor HD'])
    same(['TIVIBU SPOR 4 HD', 'TiViBUSPOR 4'])
    same(['Spor Smart 2', 'SPOR SMART 2 HD', 'SMART SPOR 2'])
    same(['Eurosport 1', 'EUROSPORT 1 HD', 'TR: Eurosport'])
    same(['Eurosport 2', 'EUROSPORT 2 HD'])
    same(['EXXEN SPORTS 1 (Mac saati Aktif olur)', 'Exxen Spor 1'])
    expect(channelKey('TABii SPOR 2')).not.toBe(channelKey('TABii SPOR 3'))
    expect(channelKey('TIVIBU SPOR 2')).not.toBe(channelKey('TIVIBU SPOR'))
  })
})

describe('channelKey on channels abroad', () => {
  it('reads a country however a panel tags it, and keeps it in the key', () => {
    for (const name of [
      'UK: Sky Sports Main Event',
      'UK | Sky Sports Main Event HD',
      '[UK] Sky Sports Main Event',
      'ᵁᴷ Sky Sports Main Event ᴴᴰ',
      'GB: SKY SPORTS MAIN EVENT FHD',
      'Sky Sports Main Event [UK]'
    ])
      expect(channelKey(name)).toBe('uk:skyspormainevent')
    expect(channelKey('Sky Sports Main Event', 'UK')).toBe('uk:skyspormainevent')
    expect(channelKey('US: ESPN 2')).toBe(channelKey('USA | ESPN2 HD'))
    expect(channelKey('DE| Sky Sport Bundesliga 1')).toBe(channelKey('DE: SKY SPORT BUNDESLIGA 1 HD'))
    expect(channelKey('AR beIN SPORTS MENA 1')).toBe(channelKey('beIN Sports MENA 1 HD', 'AR'))
    expect(channelCountry('US: ESPN')).toBe('us')
    expect(channelCountry('TR: beIN SPORTS 1')).toBeNull()
    expect(channelCountry('A Spor')).toBeNull()
    expect(channelCountry('Now TV')).toBeNull()
  })

  it('keeps each country’s channel of one name apart, Turkish ones without a country', () => {
    expect(channelKey('AR: beIN SPORTS 1')).not.toBe(channelKey('beIN SPORTS 1'))
    expect(channelKey('FR: beIN SPORTS 1')).not.toBe(channelKey('AR: beIN SPORTS 1'))
    expect(channelKey('TR: beIN SPORTS 1')).toBe(channelKey('beIN SPORTS 1', 'TR'))
    expect(channelKey('UK: Sky Sports Premier League')).not.toBe(channelKey('UK: Sky Sports Main Event'))
  })

  it('puts a listing abroad on that country’s channel, whatever language the viewer reads', () => {
    const entry: ScheduleEntry = {
      channel: 'Sky Sports Main Event',
      country: 'UK',
      start: at(17),
      stop: at(19),
      title: 'Arsenal - Chelsea',
      description: ''
    }
    const channel = (id: number, name: string, country: string | null) => ({
      id,
      name,
      logo: null,
      group: 'Sports',
      epgId: null,
      country
    })
    const official = officialGuide(
      [entry],
      [
        channel(1, 'Sky Sports Main Event', 'UK'),
        channel(2, 'UK: Sky Sports Main Event HD', null),
        channel(3, 'Sky Sports Main Event', 'DE'),
        channel(4, 'Sky Sports Main Event', null)
      ]
    )
    expect(official.channels.map((item) => item.id)).toEqual([1, 2])
    expect(parseFeedSchedule({ schedule: [entry] })).toEqual([entry])
  })

  it('joins the days’ listings, each once, and keeps two countries’ listings of one channel name apart', () => {
    const listing = (country: string | null, title = 'Arsenal - Chelsea'): ScheduleEntry => ({
      channel: 'Eurosport 1',
      ...(country ? { country } : {}),
      start: at(17),
      stop: at(19),
      title,
      description: ''
    })
    const [german, dutch, turkish, later] = [listing('de'), listing('nl'), listing(null), listing('de', 'Brest - Troyes')]
    // The next day's answer holds the German listing again, read later.
    const again = { ...german, description: 'Premier League' }
    const joined = [...joinSchedules([[german, dutch, turkish], [again, later]]).values()]
    expect(joined).toEqual([again, dutch, turkish, later])
    const panel = [
      { id: 1, name: 'Eurosport 1', logo: null, group: 'Sports', epgId: null, country: 'DE' },
      { id: 2, name: 'NL: Eurosport 1 HD', logo: null, group: 'Sports', epgId: null, country: null },
      { id: 3, name: 'Eurosport 1', logo: null, group: 'Spor', epgId: null, country: 'TR' }
    ]
    // Each country's channel then takes its own country's listings.
    const official = officialGuide(joined, panel)
    const titles = official.channels.map((named) => (official.programmes.get(named.epgId ?? '') ?? []).map((programme) => programme.title))
    expect(titles).toEqual([['Arsenal - Chelsea', 'Brest - Troyes'], ['Arsenal - Chelsea'], ['Arsenal - Chelsea']])
  })
})

describe('a match on a national channel', () => {
  it('lands on TRT 1 though TRT 1 is no sport channel', () => {
    const schedule: ScheduleEntry[] = [
      {
        channel: 'TRT 1',
        start: at(20),
        stop: at(22),
        title: 'Kızılyıldız - Trabzonspor | UEFA Avrupa Konferans Ligi Grup Maçları',
        description: ''
      }
    ]
    const official = officialGuide(schedule, [
      { id: 5, name: 'TR: TRT 1 HD', logo: null, group: 'Ulusal', epgId: 'trt1.tr', country: 'TR' }
    ])
    const fixture: FeedFixture = {
      id: 'apisports:football:2',
      sport: 'football',
      home: ['FK Crvena Zvezda'],
      away: ['Trabzonspor'],
      homeLogo: null,
      awayLogo: null,
      start: at(20),
      state: 'pre',
      clock: null,
      score: null,
      league: null
    }
    const [match] = matchFixtures(
      [fixture],
      official.channels,
      (id) => official.programmes.get(id) ?? [],
      at(18)
    )
    expect(match).toMatchObject({ channelId: 5, away: 'Trabzonspor', verified: true })
  })
})
