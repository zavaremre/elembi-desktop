import { describe, expect, it } from 'vitest'

import type { Channel, EpgEntry, Match } from '../shared/types'
import { trustedGuides, withChannelCopies } from './channelGuides'
import { eventChannelMatches, gameInName, namedHour, withEventMatches } from './eventChannels'
import type { FeedFixture } from './fixtureFeed'
import { parseFixture } from './fixtures'
import { readGuide } from './guideMatches'
import { checkGuideMatches, matchFixtures } from './matchFixtures'
import { channelKey } from './officialSchedule'
import { nearIndex, nearWord, pairedWords, withAliases } from './teamAliases'
import { teamWords } from './teamNames'

/* Ported from the mobile app's matchCoverage.test.ts: a real provider's titles and channel names (December 2026). */

const at = (hour: number, minute = 0): number => Date.UTC(2026, 11, 5, hour, minute)
const now = at(9)
const plain = { women: false, youth: false, reserve: false }

const fixture = (home: string[], away: string[], start: number): FeedFixture => ({
  id: `apisports:football:${home[0]}`,
  sport: 'football',
  home,
  away,
  homeLogo: null,
  awayLogo: null,
  start,
  state: 'pre',
  clock: null,
  score: null,
  league: null
})
const entry = (title: string, start: number, description = ''): EpgEntry => ({ title, description, start, stop: start + 2 * 3600_000 }) as EpgEntry
const channel = (id: number, name: string, epgId: string | null, group = 'Spor'): Channel => ({
  id,
  num: id,
  name,
  logo: null,
  group,
  epgId,
  country: null,
  url: '',
  archive: false
})

describe('guide titles read as matches', () => {
  it('reads the separators and live marks other countries write', () => {
    expect(parseFixture('Premier League: Arsenal v Chelsea')).toMatchObject({ home: 'Arsenal', away: 'Chelsea', league: 'Premier League' })
    expect(parseFixture('Brasileirão: Flamengo x Palmeiras')).toMatchObject({ home: 'Flamengo', away: 'Palmeiras' })
    expect(parseFixture('NBA: Lakers @ Celtics')).toMatchObject({ home: 'Lakers', away: 'Celtics' })
    expect(parseFixture('ᴸᶦᵛᵉ Galatasaray - Fenerbahçe')?.tag).toBe('live')
    expect(parseFixture('Bayern München - Borussia Dortmund (Wdh.)')?.tag).toBe('replay')
  })

  it('takes the sides after a heading, beside a bar, before an hour', () => {
    expect(parseFixture('2. Bundesliga Live - Topspiel: Hannover 96 - Hertha BSC')).toMatchObject({ home: 'Hannover 96', away: 'Hertha BSC', league: '2. Bundesliga' })
    expect(parseFixture('Sportclub live - 3. Liga: SV Meppen - RW Essen')).toMatchObject({ home: 'SV Meppen', league: '3. Liga' })
    expect(parseFixture('LASK - Fenerbahçe | UEFA Şampiyonlar Ligi Grup Maçları')?.league).toBe('UEFA Şampiyonlar Ligi Grup Maçları')
    expect(parseFixture('Arsenal vs Chelsea 20:00')).toMatchObject({ home: 'Arsenal', away: 'Chelsea' })
    expect(parseFixture('UEFA ŞAMPİYONLAR LİGİ FUTBOL KARŞILAŞMASI ROMA - SPORTING CP')?.home).toBe('ROMA')
  })

  it('reads a bare hyphen only with a description that says a game, and no show', () => {
    expect(parseFixture('Dover Athletic-Leicester City', 'FA Cup 2. Tur maçında Dover Athletic ve Leicester City')?.away).toBe('Leicester City')
    expect(parseFixture('Dover Athletic-Leicester City')).toBeNull()
    expect(parseFixture('Okur-Yazar', 'Okur-Yazar')).toBeNull()
    expect(parseFixture('Darts - World Championship')).toBeNull()
    expect(parseFixture('EPL Moments - Martin Keown')).toBeNull()
  })

  it('lists a competition match on a general channel and no film', () => {
    const guide: Record<string, EpgEntry[]> = {
      nitro: [entry('2. Bundesliga Live - Topspiel: Hannover 96 - Hertha BSC', at(19, 15))],
      ard: [entry('Mord im Revier - Ein Ruhrpott-Krimi', at(20, 15)), entry('1Live Krone 2026 - Der Radio Award', at(22))]
    }
    const found = readGuide([channel(1, 'NITRO', 'nitro', 'GERMANY'), channel(2, 'Das Erste', 'ard', 'GERMANY')], (id) => guide[id], now, at(23, 59))
    expect(found.map(({ match }) => `${match.home} - ${match.away}`)).toEqual(['Hannover 96 - Hertha BSC'])
  })
})

describe('team names the feed writes another way', () => {
  it('knows short forms, joined neighbours and near spellings', () => {
    expect(withAliases(teamWords(['Manchester United']), ['Manchester United']).has('manutd')).toBe(true)
    expect(pairedWords('Kızıl Yıldız').has('kizilyildiz')).toBe(true)
    expect(nearWord('olympiakos', nearIndex(['olympiacos']))).toBe('olympiacos')
    expect(nearWord('galatasaray', nearIndex(['galatasaraz', 'galatasarax']))).toBeNull()
  })

  it('places a fixture the guide names by a short form', () => {
    const guide = [{ ...entry('PREMIER LEAGUE (26-27) 14.HAFTA MAN UTD - COVENTRY - CANLI', at(15)), channel: 'bein3' }]
    const [match] = matchFixtures([fixture(['Manchester United'], ['Coventry'], at(15))], [channel(3, 'BEIN SPORTS 3 FHD', 'bein3')], () => guide, now)
    expect(match).toMatchObject({ channelId: 3, home: 'Manchester United', verified: true })
  })

  it('checks a listed game in Turkish against the feed in English', () => {
    const match = { channelId: 9, channelName: 'TRT 1', channelLogo: null, league: 'UEFA Konferans Ligi', sport: 'football', home: 'Kızıl Yıldız', away: 'Trabzonspor', start: at(20), stop: at(22), live: false, clock: null, tag: 'scheduled' } as Match
    const [checked] = checkGuideMatches([{ match, known: true, kind: plain, marked: true, listed: true }], [fixture(['FK Crvena Zvezda'], ['Trabzonspor'], at(20))], [], now)
    expect(checked).toMatchObject({ home: 'FK Crvena Zvezda', verified: true })
  })
})

describe('one side named', () => {
  it('keeps a heading’s context and puts no club alone on another sport', () => {
    expect(parseFixture('U18 Premier League - South: Fulham U18 - Arsenal U18')?.league).toBe('U18 Premier League - South')
    const match = { channelId: 4, channelName: 'TIVIBU SPOR 1', channelLogo: null, league: 'Spor', sport: 'other', home: 'LASK', away: 'Austia Wien', start: at(17, 15), stop: at(19), live: false, clock: null, tag: 'scheduled' } as Match
    const feed = [{ ...fixture(['Gussing Blackbirds'], ['BK Rapid Wien'], at(17)), sport: 'basketball' as const }]
    expect(checkGuideMatches([{ match, known: false, kind: plain, marked: true }], feed, [], now).map((m) => m.home)).toEqual(['LASK'])
  })
})

describe('guide ids and channel copies', () => {
  it('drops a guide that names another channel and lends it to that channel', () => {
    const channels = [
      channel(1, 'BEIN SPORTS 2', '24 HD.tr'),
      channel(2, 'BEIN SPORTS 2 FULL', 'Spor Smart 2.tr'),
      channel(3, 'SPOR SMART 2', 'SPORSMART 2'),
      channel(4, '24 TV', '24 TV.tr'),
      channel(5, 'BEIN SPORTs 1 FEED', 'beIN SPORTS 1.tr'),
      channel(6, 'SPOR SMART', 'ANIXE HD')
    ]
    expect(trustedGuides(channels, (id) => id !== 'SPORSMART 2').map((c) => c.epgId)).toEqual([null, null, 'Spor Smart 2.tr', '24 TV.tr', 'beIN SPORTS 1.tr', 'ANIXE HD'])
  })

  it('offers the copies of a match’s channel', () => {
    const match = { channelId: 7, channelName: 'BEIN SPORTS 1', alternatives: [] } as unknown as Match
    const copies = [channel(7, 'BEIN SPORTS 1', 'b1'), channel(8, 'BEIN SPORTS 1 SD', null), channel(9, 'BEIN SPORTS 1 FULL', null), channel(10, 'BEIN SPORTS 2', null)]
    expect(withChannelCopies([match], copies)[0]?.alternatives?.map((o) => o.channelId)).toEqual([8, 9])
  })

  it('takes a name and its numbered first channel for copies, unless the schedule lists them as two', () => {
    const on = (channelId: number, channelName: string) => ({ channelId, channelName, alternatives: [] }) as unknown as Match
    const matches = [on(1, 'Tivibu Spor'), on(2, 'Tivibu Spor 1'), on(5, 'BEIN SPORTS')]
    const panel = [
      channel(1, 'Tivibu Spor', null),
      channel(2, 'Tivibu Spor 1', null),
      channel(3, 'TIVIBU SPOR 1 FHD', null),
      channel(4, 'TIVIBU SPOR HD', null),
      channel(5, 'BEIN SPORTS', null),
      channel(6, 'BEIN SPORTS 1 FULL', null)
    ]
    const copies = (apart?: Set<string>) => withChannelCopies(matches, panel, apart).map((m) => m.alternatives?.map((o) => o.channelId))
    expect(copies()).toEqual([[2, 3, 4], [1, 3, 4], [6]])
    // officialGuide's `apart`: the schedule lists "Tivibu Spor" and "Tivibu Spor 1", and only "beIN SPORTS 1".
    expect(copies(new Set([channelKey('Tivibu Spor')]))).toEqual([[4], [3], [6]])
  })
})

describe('event channels', () => {
  it('reads the game and hour in a channel’s name', () => {
    expect(gameInName('UK: EPL 01: Arsenal vs Chelsea 20:00')).toMatchObject({ home: 'Arsenal', away: 'Chelsea' })
    expect(gameInName('DAZN EVENT 03 | Bayern - Dortmund 20:30')).toMatchObject({ home: 'Bayern', away: 'Dortmund' })
    for (const name of ['DAZN EVENT 01', 'Sky Sport Bundesliga 1', 'EXXEN SPORTS 1 (Mac saati Aktif olur)', 'NFL Network: Live']) expect(gameInName(name)).toBeNull()
    expect(namedHour(20, 0, 'Europe/London', now)).toBe(at(20))
    expect(namedHour(20, 0, 'Europe/Berlin', now)).toBe(at(19))
  })

  it('lists the feed’s game on the event channel and merges one already found', () => {
    const channels = [
      channel(21, 'UK: EPL 01: Man Utd vs Coventry 15:00', null, 'UK EVENTS'),
      channel(22, 'DAZN EVENT 02 | Union Berlin - Hamburger SV', null, 'Sport Germany'),
      channel(23, 'PPV 3: Unknown FC - Nobody United', null, 'PPV')
    ]
    const fixtures = [fixture(['Manchester United'], ['Coventry'], at(15)), fixture(['1. FC Union Berlin', 'Union Berlin'], ['Hamburger SV'], at(14, 30))]
    const events = eventChannelMatches(channels, fixtures, now, at(23, 59))
    expect(events.map((m) => [m.channelId, m.start, m.verified])).toEqual([
      [21, at(15), true],
      [22, at(14, 30), true]
    ])
    const found = { channelId: 3, channelName: 'BEIN SPORTS 3', home: 'Manchester United', away: 'Coventry', start: at(15), alternatives: [] } as unknown as Match
    expect(withEventMatches([found], events.slice(0, 1))[0]?.alternatives).toEqual([{ channelId: 21, channelName: 'UK: EPL 01: Man Utd vs Coventry 15:00' }])
  })
})
