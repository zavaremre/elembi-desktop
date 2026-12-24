import { describe, expect, it } from 'vitest'

import type { EpgEntry, Match, Sport } from '../shared/types'
import { type FeedFixture, parseFeedFixtures, sportsFeedUrl, sportsFeedUrls } from './fixtureFeed'
import { checkGuideMatches, matchFixtures } from './matchFixtures'
import type { TeamKind } from './teamNames'

/* Ported from the mobile app's matchFixtures.test.ts, so both apps place the same games the same way. */

type Programme = EpgEntry & { channel: string }

/** A guide match as the mobile tests write it: a sport it does not name is null. */
type GuideEntry = Omit<Match, 'sport'> & { sport: Sport | null; kind?: TeamKind; marked?: boolean }

/** The desktop's checkGuideMatches takes what the mobile Match carries beside the match. */
const check = (entries: readonly GuideEntry[], feed: FeedFixture[], placed: readonly GuideEntry[], at: number): Match[] =>
  checkGuideMatches(
    entries.map(({ kind, marked, ...match }) => ({
      match: { ...match, sport: match.sport ?? 'other' },
      known: match.sport !== null,
      kind: kind ?? { women: false, youth: false, reserve: false },
      marked: marked ?? false
    })),
    feed,
    placed.map((match) => ({ ...match, sport: match.sport ?? 'other' })),
    at
  ).map((match) => (entries.some((entry) => entry.sport === null) && match.sport === 'other' ? { ...match, sport: null } : match)) as never

const at = (hour: number, minute = 0): number => Date.UTC(2026, 11, 10, hour, minute)
const now = at(19)

const fixture = (
  home: string[],
  away: string[],
  start: number,
  state: FeedFixture['state'] = 'pre'
): FeedFixture => ({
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

const programme = (channel: string, title: string, start: number): Programme => ({
  channel,
  title,
  description: '',
  start,
  stop: start + 2 * 3600_000
})

describe('matchFixtures', () => {
  const channels = [
    { id: 1, name: 'TR: beIN SPORTS 2 ᴴᴰ', logo: null, group: 'Spor', epgId: 'bein2' },
    { id: 2, name: 'TR: beIN SPORTS 2 FHD', logo: null, group: 'Spor', epgId: 'bein2fhd' },
    { id: 3, name: 'TR: beIN SPORTS 1 ᴴᴰ', logo: null, group: 'Spor', epgId: 'bein1' }
  ]
  const guide: Record<string, Programme[]> = {
    bein2: [programme('bein2', 'UEFA Avrupa Ligi: Hoffenheim - Anderlecht', at(19, 30))],
    bein2fhd: [programme('bein2fhd', 'UEFA Avrupa Ligi: Hoffenheim - Anderlecht', at(19, 30))],
    bein1: [programme('bein1', 'Bayern Münih - Arsenal CANLI', at(19, 45))]
  }
  const of = (id: string) => guide[id] ?? []

  it('finds a fixture by the guide naming both teams, not by the channel name', () => {
    const [match] = matchFixtures(
      [fixture(['TSG Hoffenheim', 'Hoffenheim'], ['Anderlecht'], at(19, 45))],
      channels,
      of,
      now
    )
    expect(match?.channelId).toBe(2)
    expect(match?.alternatives).toEqual([{ channelId: 1, channelName: 'TR: beIN SPORTS 2 ᴴᴰ' }])
    expect(match?.verified).toBe(true)
  })

  it('matches English names to Turkish ones, and takes the score and the minute from the feed', () => {
    const [match] = matchFixtures(
      [{ ...fixture(['Bayern Munich'], ['Arsenal'], at(19, 45), 'in'), readAt: at(20, 50) }],
      channels,
      of,
      at(21)
    )
    // The feed's "67'", read ten minutes ago; the 75 minutes since kick-off tell nothing.
    expect(match).toMatchObject({
      channelId: 3,
      live: true,
      tag: 'live',
      clock: { minute: 77, added: false }
    })
    expect(match?.score).toEqual({ home: '1', away: '0' })
  })

  it('takes a game the feed last saw before kick-off for live once it has kicked off', () => {
    const bayern = [fixture(['Bayern Munich'], ['Arsenal'], at(19, 45))]
    expect(matchFixtures(bayern, channels, of, at(19, 40))[0]).toMatchObject({
      live: false,
      tag: 'scheduled'
    })
    expect(matchFixtures(bayern, channels, of, at(20))[0]).toMatchObject({
      live: true,
      tag: 'live',
      clock: null
    })
  })

  it('says a game is awaited, with no minute, when the feed read after its hour still has it not begun', () => {
    const late = [{ ...fixture(['Bayern Munich'], ['Arsenal'], at(19, 45)), readAt: at(19, 55) }]
    expect(matchFixtures(late, channels, of, at(20))[0]).toMatchObject({ live: true, tag: 'live', clock: 'awaited' })
  })

  it('leaves out a game the feed still calls played once its usual length and its slot have run out', () => {
    const bayern = [fixture(['Bayern Munich'], ['Arsenal'], at(19, 45), 'in')]
    expect(matchFixtures(bayern, channels, of, at(21, 30))[0]).toMatchObject({ live: true })
    // Slot 19:45-21:45 and a football game's 125 minutes at most: over at 21:50 whatever the feed last read.
    expect(matchFixtures(bayern, channels, of, at(21, 50))).toEqual([])
  })

  it('places a fixture by one side when the guide names the other in Turkish or not at all', () => {
    const exxen = [{ id: 4, name: 'EXXEN SPOR 1', logo: null, group: 'Spor', epgId: 'exxen' }]
    const conference = { exxen: [programme('exxen', 'UEFA Konferans Ligi: Kopenhag - Lugano', at(17, 45))] }
    const [match] = matchFixtures(
      [fixture(['F.C. København', 'København'], ['FC Lugano', 'Lugano'], at(17, 45))],
      exxen,
      (id) => conference[id as 'exxen'] ?? [],
      now
    )
    expect(match?.channelId).toBe(4)
    const trabzon = {
      exxen: [
        { ...programme('exxen', 'UEFA Konferans Ligi', at(17, 45)), description: 'Jablonec - Trabzonspor' }
      ]
    }
    expect(
      matchFixtures(
        [fixture(['Jablonec'], ['Trabzonspor'], at(17, 45))],
        exxen,
        (id) => trabzon[id as 'exxen'] ?? [],
        now
      )
    ).toHaveLength(1)
  })

  it('does not place a fixture by one side named in a programme that is no match', () => {
    const news = { bein1: [programme('bein1', 'Sabah Haberleri', at(9))] }
    expect(
      matchFixtures(
        [fixture(['Sabah FA'], ['Kuala Lumpur FA'], at(9))],
        channels,
        (id) => news[id as 'bein1'] ?? [],
        now
      )
    ).toEqual([])
  })

  it('does not place a fixture by a word many clubs share', () => {
    const salzburg = { bein1: [programme('bein1', 'Red Bull Salzburg - Sparta Prag', at(19, 45))] }
    expect(
      matchFixtures(
        [fixture(['Red Star Belgrade', 'Red Star'], ['Iberia 1999'], at(19, 45))],
        channels,
        (id) => salzburg[id as 'bein1'] ?? [],
        now
      )
    ).toEqual([])
  })

  it('keeps a game the feed last saw in extra time past its slot', () => {
    const extra = { ...fixture(['Bayern Munich'], ['Arsenal'], at(19, 45), 'in'), clock: "105'" }
    expect(matchFixtures([extra], channels, of, at(22, 10))[0]).toMatchObject({ live: true })
    expect(matchFixtures([extra], channels, of, at(22, 45))).toEqual([])
  })

  it('takes a slot that opens with the build-up and runs on through the game', () => {
    const early = { bein1: [{ ...programme('bein1', 'Eyüpspor - Galatasaray', at(18)), stop: at(21) }] }
    const [match] = matchFixtures(
      [fixture(['Eyüpspor'], ['Galatasaray'], at(19))],
      channels,
      (id) => early[id as 'bein1'] ?? [],
      now
    )
    expect(match).toMatchObject({ channelId: 3, start: at(19) })
    // The build-up on another channel, over at kick-off, is not a place to watch the game.
    const buildUp = { bein1: [{ ...programme('bein1', 'Eyüpspor - Galatasaray', at(18, 30)), stop: at(19) }] }
    expect(
      matchFixtures(
        [fixture(['Eyüpspor'], ['Galatasaray'], at(19))],
        channels,
        (id) => buildUp[id as 'bein1'] ?? [],
        now
      )
    ).toEqual([])
    // A programme over before the game is another showing of the pair, not this game.
    const before = { bein1: [{ ...programme('bein1', 'Eyüpspor - Galatasaray', at(17)), stop: at(18, 50) }] }
    expect(
      matchFixtures(
        [fixture(['Eyüpspor'], ['Galatasaray'], at(19))],
        channels,
        (id) => before[id as 'bein1'] ?? [],
        now
      )
    ).toEqual([])
  })

  it("does not put a club's other team on its first team's programme", () => {
    const derby = {
      bein1: [programme('bein1', 'SUPER LIG (26-27) 14. HAFTA Fenerbahçe - Başakşehir', at(19))]
    }
    const on = (id: string) => derby[id as 'bein1'] ?? []
    const volleyball: FeedFixture = {
      ...fixture(['Fenerbahce 2 W'], ['Karsiyaka W'], at(19)),
      sport: 'volleyball'
    }
    expect(matchFixtures([volleyball], channels, on, now)).toEqual([])
    const basketball: FeedFixture = { ...fixture(['Fenerbahce'], ['Zalgiris'], at(19)), sport: 'basketball' }
    expect(matchFixtures([basketball], channels, on, now)).toEqual([])
    const youth = fixture(['Fenerbahce U19'], ['Istanbul Basaksehir U19'], at(19))
    expect(matchFixtures([youth], channels, on, now)).toEqual([])
    // Said to be theirs, it is.
    const said = { bein1: [programme('bein1', 'U19 Elit Ligi: Fenerbahçe - Başakşehir', at(19))] }
    expect(matchFixtures([youth], channels, (id) => said[id as 'bein1'] ?? [], now)).toHaveLength(1)
  })

  it('places a women\u2019s game both sides of which are named, said or not', () => {
    const women: FeedFixture = { ...fixture(['Vakifbank W'], ['Eczacibasi W'], at(19)), sport: 'volleyball' }
    const unsaid = { bein1: [programme('bein1', 'VakıfBank - Eczacıbaşı', at(19))] }
    expect(matchFixtures([women], channels, (id) => unsaid[id as 'bein1'] ?? [], now)).toHaveLength(1)
    // A programme that says another sport is the clubs' other game.
    const football = { bein1: [programme('bein1', 'Süper Lig: VakıfBank - Eczacıbaşı', at(19))] }
    expect(matchFixtures([women], channels, (id) => football[id as 'bein1'] ?? [], now)).toEqual([])
  })

  it('gives a programme to the one fixture it names best', () => {
    const efeler = { bein1: [programme('bein1', 'Efeler Ligi: Galatasaray - İstanbul BB', at(16))] }
    const men: FeedFixture = { ...fixture(['Galatasaray'], ['Istanbul BB'], at(16)), sport: 'volleyball' }
    const women: FeedFixture = {
      ...fixture(['Galatasaray W'], ['Istanbul BB W'], at(16)),
      id: 'women',
      sport: 'volleyball'
    }
    const placed = matchFixtures([women, men], channels, (id) => efeler[id as 'bein1'] ?? [], at(15))
    expect(placed.map((match) => match.home)).toEqual(['Galatasaray'])
  })

  it('does not place a fixture by one side on a programme of that side against another known team', () => {
    const replay = { bein1: [programme('bein1', 'Galatasaray - Kasımpaşa', at(19))] }
    const on = (id: string) => replay[id as 'bein1'] ?? []
    const game = fixture(['Eyüpspor'], ['Galatasaray'], at(19))
    // Alone, the other side could be the guide's own name for Eyüpspor.
    expect(matchFixtures([game], channels, on, now)).toHaveLength(1)
    const known = fixture(['Kasimpasa'], ['Rizespor'], at(14))
    expect(matchFixtures([game, known], channels, on, now)).toEqual([])
  })

  it('takes a club by its name with or without "spor", though its under-19s carry the other form', () => {
    // 2026-12-11: the feed had "Çorum FK - Amed" and, that afternoon, "Corum U19 - Amedspor U19".
    const feed = [
      fixture(['Çorum FK'], ['Amed'], at(17)),
      { ...fixture(['Corum U19'], ['Amedspor U19'], at(12), 'post'), id: 'u19' }
    ]
    const guideOf = (title: string) => (id: string) =>
      id === 'bein1' ? [programme('bein1', title, at(17))] : []
    for (const title of [
      'Trendyol Süper Lig: Çorum FK - Amedspor',
      'Çorumspor - Amedspor',
      'Çorum FK - Amed SK'
    ]) {
      const [match] = matchFixtures(feed, channels, guideOf(title), at(17, 20))
      expect(match).toMatchObject({ channelId: 3, home: 'Çorum FK', away: 'Amed', live: true })
    }
  })

  it('leaves out a fixture no channel shows, and one already over', () => {
    expect(matchFixtures([fixture(['Juventus'], ['Ajax'], at(19, 45))], channels, of, now)).toEqual([])
    expect(
      matchFixtures([fixture(['Bayern Munich'], ['Arsenal'], at(19, 45), 'post')], channels, of, now)
    ).toEqual([])
  })
})

describe('checkGuideMatches', () => {
  const guideMatch = (
    home: string,
    away: string,
    start: number,
    sport: GuideEntry['sport'] = 'football'
  ): GuideEntry => ({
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
    clock: null,
    tag: 'live'
  })

  it('takes a team that plays at another time that day for a replay', () => {
    const feed = [fixture(['RB Salzburg', 'Salzburg'], ['Sparta Prague'], at(20))]
    const [checked] = check([guideMatch('Altach', 'Salzburg', at(11, 45))], feed, [], now)
    expect(checked).toMatchObject({ live: false, tag: 'replay' })
  })

  it("takes yesterday's game shown again today under its old title for a replay", () => {
    const yesterday = [fixture(['AEK Athens'], ['Galatasaray'], Date.UTC(2026, 11, 9, 17, 45), 'post')]
    const [checked] = check([guideMatch('Ligi: AEK', 'Galatasaray', at(16))], yesterday, [], now)
    // Under the feed's names for the game: the guide's can carry half its title.
    expect(checked).toMatchObject({ home: 'AEK Athens', away: 'Galatasaray', live: false, tag: 'replay' })
  })

  it('drops the guide copy of a game the feed knows is over', () => {
    const feed = [fixture(['Bayern Munich'], ['Arsenal'], at(16), 'post')]
    expect(check([guideMatch('Bayern Münih', 'Arsenal', at(16))], feed, [], now)).toEqual([])
  })

  it('does not mistake one sport for another, and keeps what the feed does not know', () => {
    const feed = [fixture(['Fenerbahce'], ['Galatasaray'], at(17))]
    const basketball = guideMatch('Fenerbahçe', 'Anadolu Efes', at(20), 'basketball')
    const unknown = guideMatch('Ümraniyespor', 'Boluspor', at(12, 30))
    expect(check([basketball, unknown], feed, [], now)).toEqual([basketball, unknown])
  })

  it('gives a guide match the feed could not place its sport, score and logos', () => {
    const feed = [
      { ...fixture(['Sesi Bauru W'], ['Vakifbank W'], at(20), 'in'), sport: 'volleyball' as const }
    ]
    const [checked] = check([guideMatch('Vakıfbank', 'Volei Bauru', at(20), null)], feed, [], now)
    expect(checked).toMatchObject({ sport: 'volleyball', score: { home: '1', away: '0' }, verified: true })
  })

  it('leaves out a guide entry of no known sport the football feed does not know', () => {
    const feed = [fixture(['Bayern Munich'], ['Arsenal'], at(19, 45))]
    const show = guideMatch('Vicky Chakalaka', 'From Stage to Track', at(18, 45), null)
    expect(check([show], feed, [], now)).toEqual([])
    expect(check([show], [], [], now)).toEqual([show])
  })

  it('makes a guide match the feed knows the feed\u2019s game: its sides and its kick-off, not the slot\u2019s', () => {
    const feed = [fixture(['Bayern Munich'], ['Arsenal'], at(19, 45))]
    const slot = { ...guideMatch('Bayern Münih', 'Arsenal', at(19)), stop: at(22) }
    const [checked] = check([slot], feed, [], at(18))
    expect(checked).toMatchObject({
      home: 'Bayern Munich',
      away: 'Arsenal',
      start: at(19, 45),
      stop: at(22),
      live: false,
      tag: 'scheduled',
      verified: true
    })
  })

  it('takes a guide match for the feed\u2019s game when it writes a side with "spor"', () => {
    const feed = [
      fixture(['Çorum FK'], ['Amed'], at(17)),
      { ...fixture(['Corum U19'], ['Amedspor U19'], at(12), 'post'), id: 'u19' }
    ]
    const [checked] = check([guideMatch('Çorum FK', 'Amedspor', at(17))], feed, [], at(17, 20))
    expect(checked).toMatchObject({ home: 'Çorum FK', away: 'Amed', live: true, tag: 'live', verified: true })
  })

  it('leaves out the build-up to a game the feed has, which is no second match', () => {
    const feed = [fixture(['Galatasaray'], ['Fenerbahce'], at(20))]
    const buildUp = { ...guideMatch('Galatasaray', 'Fenerbahçe', at(19)), stop: at(20) }
    expect(check([buildUp], feed, [], at(18))).toEqual([])
  })

  it('does not list a game twice when the guide\u2019s words read as another sport', () => {
    const feed: FeedFixture[] = [
      { ...fixture(['Fenerbahce'], ['Anadolu Efes'], at(20, 45)), sport: 'basketball' }
    ]
    const placed = [{ ...guideMatch('Fenerbahce', 'Anadolu Efes', at(20, 45), 'basketball'), verified: true }]
    // "THY Avrupa Ligi" reads as football's.
    const guide = guideMatch('Fenerbahçe Beko', 'Anadolu Efes', at(20, 45), 'football')
    expect(check([guide], feed, placed, now)).toEqual([])
  })

  it('does not call a match a replay over a word two clubs share', () => {
    const feed = [fixture(['Atletico Madrid'], ['Getafe'], at(14))]
    const clasico = guideMatch('Real Madrid', 'Barcelona', at(21))
    expect(check([clasico], feed, [], now)).toEqual([clasico])
  })

  it('does not call the first team\u2019s match a replay because its under-19s play that day', () => {
    const feed = [fixture(['Galatasaray U19'], ['Eyupspor U19'], at(13))]
    const first = guideMatch('Galatasaray', 'Kasımpaşa', at(19))
    expect(check([first], feed, [], now)).toEqual([first])
  })

  it('takes a programme of a team that plays another game that day for a replay', () => {
    const feed = [fixture(['Eyüpspor'], ['Galatasaray'], at(19))]
    const [checked] = check(
      [guideMatch('Galatasaray', 'Kasımpaşa', at(14))],
      feed,
      [],
      at(14, 30)
    )
    expect(checked).toMatchObject({ home: 'Galatasaray', away: 'Kasımpaşa', live: false, tag: 'replay' })
  })

  it('does not call live a match the feed has no game for, where it lists every game, unless the title does', () => {
    // API-Sports' football is every match of the day; the helper's ESPN list is not.
    const every = [
      { ...fixture(['Bayern Munich'], ['Arsenal'], at(21)), id: 'apisports:football:1' },
      { ...fixture(['Boluspor'], ['Bandirmaspor'], at(13) - 48 * 3600_000), id: 'apisports:football:2' }
    ]
    const old = guideMatch('Ümraniyespor', 'Boluspor', at(18, 30))
    expect(check([old], every, [], now)).toEqual([{ ...old, live: false, tag: 'scheduled' }])
    const said = { ...old, marked: true }
    // The desktop keeps "marked" beside the match rather than on it, so the match comes back without it.
    expect(check([said], every, [], now)).toEqual([old])
    expect(check([old], [fixture(['Bayern Munich'], ['Arsenal'], at(21))], [], now)).toEqual([
      old
    ])
    // Sides the feed has never heard of are the guide's to tell: a panel's own fixtures stay live.
    const own = guideMatch('Elembi Siyah', 'Elembi Beyaz', at(18, 30))
    expect(check([own], every, [], now)).toEqual([own])
  })

  it('takes a football side that plays the next day for not playing today', () => {
    const feed = [fixture(['Fenerbahce'], ['Rizespor'], at(19) + 24 * 3600_000)]
    const [checked] = check([guideMatch('Fenerbahçe', 'Trabzonspor', at(14))], feed, [], now)
    expect(checked).toMatchObject({ live: false, tag: 'replay' })
  })

  it('keeps a guide entry of no known sport whose own title says it is a match', () => {
    const feed = [fixture(['Bayern Munich'], ['Arsenal'], at(19, 45))]
    const friendly = { ...guideMatch('Galatasaray', 'Sturm Graz', at(18), null), marked: true }
    const { marked: _marked, ...listed } = friendly
    expect(check([friendly], feed, [], now)).toEqual([listed])
  })

  describe('a broadcast the football list of its day does not have', () => {
    const DAY_MS = 24 * 3600_000
    /** A complete list (API-Sports) of made-up clubs, one game on each of [starts]. */
    const listOf = (...starts: number[]): FeedFixture[] =>
      starts.map((start, index) => ({ ...fixture([`Çamlıdere ${index}`], [`Yolva ${index}`], start), id: `apisports:football:${index}` }))
    const day = listOf(at(13), at(17))
    const tagOf = (entry: GuideEntry, feed: FeedFixture[]): string | undefined => check([entry], feed, [], now)[0]?.tag
    const old = guideMatch('Yeşilovaspor', 'Kumlukspor', at(18, 45))

    it('is the game shown again, on air or still to come', () => {
      expect(check([old], day, [], now)).toMatchObject([{ home: 'Yeşilovaspor', live: false, clock: null, tag: 'replay', sport: 'football' }])
      const later = { ...old, start: at(19, 45), stop: at(22), live: false, tag: 'scheduled' as const }
      expect(tagOf(later, day)).toBe('replay')
    })

    it('is so whether its clubs are known by their name or by the feed', () => {
      const plays = { ...fixture(['Akbelen'], ['Doruk'], at(20) + DAY_MS), id: 'apisports:football:9' }
      const known = guideMatch('Akbelen', 'Vadi', at(18, 45))
      expect(tagOf(known, [...day, { ...plays, start: at(20) - 3 * DAY_MS }])).toBe('replay')
    })

    it('stays live when its title says so', () => {
      expect(tagOf({ ...old, marked: true }, day)).toBe('live')
    })

    it('stays as it was on a day whose list was not read', () => {
      expect(tagOf(old, listOf(at(17) - DAY_MS))).toBe('live')
      expect(tagOf(old, [fixture(['Çamlıdere'], ['Yolva'], at(17))])).toBe('live')
      expect(tagOf(old, [])).toBe('live')
      // A slot minutes before midnight can be a game of the next day (Turkish time).
      const midnight = { ...old, start: at(20, 40), stop: at(23), live: false, tag: 'scheduled' as const }
      expect(tagOf(midnight, day)).toBe('scheduled')
      expect(tagOf(midnight, [...day, ...listOf(at(17) + DAY_MS)])).toBe('replay')
    })

    it('is never hidden when a game at that hour may be it under another spelling', () => {
      const alike = { ...fixture(['Yeşilovaspor Kulübü 1923'], ['Atletik Kumluk'], at(19, 20)), id: 'apisports:football:8' }
      expect(tagOf(old, [...day, alike])).not.toBe('replay')
      const oneSide = { ...fixture(['Vadi Yeşilovaspor'], ['Doruk'], at(18, 10)), id: 'apisports:volleyball:8', sport: 'volleyball' as const }
      expect(tagOf(old, [...day, oneSide])).not.toBe('replay')
    })

    it('stays as it was when neither side is a club the app can tell', () => {
      expect(tagOf(guideMatch('Norveç', 'İsveç', at(18, 45)), day)).toBe('live')
      expect(tagOf(guideMatch('Elembi Siyah', 'Elembi Beyaz', at(18, 45)), day)).toBe('live')
    })

    it('stays as it was in what the list does not cover', () => {
      for (const league of ['Hazırlık Maçı', 'Club Friendlies', 'Futsal Ligi', 'Plaj Futbolu', 'Amatör Lig', 'Efsaneler Kupası'])
        expect(tagOf({ ...old, league }, day)).not.toBe('replay')
      for (const kind of [
        { women: true, youth: false, reserve: false },
        { women: false, youth: true, reserve: false },
        { women: false, youth: false, reserve: true }
      ])
        expect(tagOf({ ...old, kind }, day)).not.toBe('replay')
      expect(tagOf({ ...old, sport: 'volleyball' }, day)).toBe('live')
    })
  })

  describe('a broadcast of no named sport the feed does not know', () => {
    const feed = [fixture(['Çamlıdere'], ['Yolva'], at(17))]
    const page = (home: string, away: string, more: Partial<GuideEntry> = {}): Match[] =>
      check([{ ...guideMatch(home, away, at(18, 45), null), ...more }], feed, [], now)

    it('is shown again when one side is a club, and is never dropped', () => {
      expect(page('Yeşilovaspor', 'Doruk')).toMatchObject([{ home: 'Yeşilovaspor', away: 'Doruk', live: false, tag: 'replay' }])
      expect(page('68 Akbelen Belediye Spor', 'Doruk FK')).toMatchObject([{ tag: 'replay' }])
      expect(page('Çamlıdere', 'Doruk')).toMatchObject([{ tag: 'replay' }])
    })

    it('stays out when it is no match', () => {
      expect(page('Yeşilovaspor', 'Basın Toplantısı')).toEqual([])
      expect(page('Yeşilovaspor', 'Vera Lindqvist', { league: 'Spor Programi' })).toEqual([])
      expect(page('Yeşilovaspor', 'Doruk', { live: false, tag: 'highlights' })).toEqual([])
      expect(page('Vicky Chakalaka', 'From Stage to Track')).toEqual([])
    })
  })

  describe('a European cup game the complete football list lacks', () => {
    // 2026-12-20, a Sunday: tabii Spor airs an old Champions League game at 18:20 Istanbul; the day's list
    // (api-sports, complete) has no LASK or Fenerbahçe football game, but games up to 23:00.
    const sunday = (hour: number, minute = 0): number => Date.UTC(2026, 11, 20, hour, minute)
    const list: FeedFixture[] = [
      { ...fixture(['Lens'], ['Reipertswiller'], sunday(20)), id: 'apisports:football:1' },
      { ...fixture(['Fenerbahce'], ['Turk Telekom'], sunday(14, 30)), id: 'apisports:basketball:2', sport: 'basketball' }
    ]
    const tabii = (home: string, away: string, start: number, league: string): GuideEntry => ({
      ...guideMatch(home, away, start),
      channelName: 'TABii SPOR',
      league,
      live: false,
      tag: 'scheduled'
    })
    const lask = tabii('LASK', 'Fenerbahçe', sunday(15, 20), 'UEFA Şampiyonlar Ligi Grup Maçları')

    it('is the game shown again', () => {
      const [checked] = check([lask], list, [], sunday(15))
      expect(checked).toMatchObject({ home: 'LASK', away: 'Fenerbahçe', live: false, tag: 'replay' })
    })

    it('is the game itself when the list has it at its kick-off', () => {
      const tonight = [...list, { ...fixture(['LASK Linz'], ['Fenerbahce'], sunday(15, 30)), id: 'apisports:football:3' }]
      const [checked] = check([lask], tonight, [], sunday(15))
      expect(checked).toMatchObject({ tag: 'scheduled', verified: true })
    })

    it('stays a game when its title says live, or the list has not reached its hour', () => {
      const said = { ...lask, marked: true }
      expect(check([said], list, [], sunday(15))[0]).not.toMatchObject({ tag: 'replay' })
      const tomorrow = { ...lask, start: sunday(15, 20) + 24 * 3600_000, stop: sunday(17) + 24 * 3600_000 }
      expect(check([tomorrow], list, [], sunday(15))[0]).not.toMatchObject({ tag: 'replay' })
    })

    it('leaves the other competitions and the youth cups as they were', () => {
      const cup = tabii('Lask', 'Sturm Graz', sunday(15, 20), 'ÖFB Cup')
      expect(check([cup], list, [], sunday(15))[0]).not.toMatchObject({ tag: 'replay' })
      const league = tabii('Galatasaray', 'Göztepe', sunday(15, 20), 'Trendyol Süper Lig')
      expect(check([league], list, [], sunday(15))[0]).not.toMatchObject({ tag: 'replay' })
      const youth = {
        ...tabii('LASK U19', 'Fenerbahçe U19', sunday(15, 20), 'UEFA Youth League'),
        kind: { women: false, youth: true, reserve: false }
      }
      expect(check([youth], list, [], sunday(15))[0]).not.toMatchObject({ tag: 'replay' })
    })
  })

  it('drops the guide copy of a game the feed placed on a channel', () => {
    const feed = [fixture(['Bayern Munich'], ['Arsenal'], at(19, 45))]
    const placed = [{ ...guideMatch('Bayern Munich', 'Arsenal', at(19, 45)), verified: true }]
    expect(check([guideMatch('Bayern Münih', 'Arsenal', at(19, 45))], feed, placed, now)).toEqual(
      []
    )
  })
})

describe('the desktop guide', () => {
  it('keeps a darts game the guide named, though the feed does not know it', () => {
    const feed = [fixture(['Bayern Munich'], ['Arsenal'], at(19, 45))]
    const darts: Match = {
      channelId: 9,
      channelName: 'TIVIBU SPOR 1',
      channelLogo: null,
      league: 'Spor',
      sport: 'other',
      home: 'Littler',
      away: 'Humphries',
      start: at(21),
      stop: at(23),
      live: false,
      clock: null,
      tag: 'scheduled'
    }
    const plain = { women: false, youth: false, reserve: false }
    expect(checkGuideMatches([{ match: darts, known: true, kind: plain, marked: false }], feed, [], now)).toEqual([darts])
  })

  it('gives a guide match the feed’s minute, and none to a game the feed does not have', () => {
    const plain = { women: false, youth: false, reserve: false }
    const entry = (home: string, away: string): Match => ({
      channelId: 9,
      channelName: 'TIVIBU SPOR 1',
      channelLogo: null,
      league: 'Spor',
      sport: 'football',
      home,
      away,
      start: at(18),
      stop: at(20),
      live: true,
      clock: null,
      tag: 'live'
    })
    const known = { ...fixture(['Eyüpspor'], ['Galatasaray'], at(18), 'in'), clock: "50'", readAt: at(18, 58) }
    const [found, unknown] = checkGuideMatches(
      [entry('Eyüpspor', 'Galatasaray'), entry('Kuşadası', 'Söke')].map((match) => ({ match, known: true, kind: plain, marked: true })),
      [known],
      [],
      now
    )
    expect(found).toMatchObject({ live: true, clock: { minute: 52, added: false } })
    expect(unknown).toMatchObject({ live: true, clock: null })
  })
})

describe('the sports feed', () => {
  it('asks for the day in Turkish time', () => {
    expect(sportsFeedUrl(Date.UTC(2026, 11, 10, 22, 30))).toMatch(/fixtures\?date=2026-12-11&credits=1$/)
  })

  it("reads yesterday's, today's and tomorrow's lists", () => {
    expect(sportsFeedUrls(Date.UTC(2026, 11, 10, 22, 30)).map((url) => new URL(url).searchParams.get('date'))).toEqual([
      '2026-12-10',
      '2026-12-11',
      '2026-12-12'
    ])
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
        homeLogo: null,
        awayLogo: null,
        start: Date.UTC(2026, 11, 10, 17, 45),
        state: 'in',
        clock: 'Q3 05',
        score: { home: '61', away: '58' },
        league: 'Euroleague'
      }
    ])
  })
})
