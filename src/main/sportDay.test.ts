import { describe, expect, it } from 'vitest'

import type { Match } from '../shared/types'
import { preferBroadcasts } from './broadcastOrder'
import { markReruns, mergeSameGames, withCompetitions } from './sportDay'

const at = (hour: number, minute = 0): number => Date.UTC(2026, 11, 19, hour, minute)

const match = (home: string, start: number, more: Partial<Match> = {}): Match => ({
  channelId: 1,
  channelName: 'beIN SPORTS 1',
  channelLogo: null,
  league: 'Süper Lig',
  home,
  away: `${home} Away`,
  start,
  stop: start + 2 * 3600_000,
  live: false,
  clock: null,
  tag: 'scheduled',
  sport: 'football',
  ...more
})

describe('markReruns', () => {
  const game = (channelName: string, start: number, more: Partial<Match> = {}): Match => ({
    ...match('Galatasaray', start, { away: 'Alanyaspor', channelName }),
    ...more
  })

  it('makes a later unmarked showing of a game another channel aired a replay, saying when it aired', () => {
    // beIN SPORTS 1 live at 16:00, beIN SPORTS 3 shows it again at 21:30 under the same plain title.
    const [live, again] = markReruns([
      game('beIN SPORTS 1', at(16), { verified: true, tag: 'live', live: true }),
      game('beIN SPORTS 3', at(21, 30))
    ])
    expect(live?.tag).toBe('live')
    expect(again).toMatchObject({ tag: 'replay', live: false, airedAt: at(16) })
  })

  it('leaves the copies at the same hour, a slot that runs into the next showing and the feed’s game alone', () => {
    const rows = markReruns([
      game('beIN SPORTS 1', at(16)),
      game('beIN SPORTS 1 HD', at(16)),
      // A build-up and match slot from 14:00 to 18:00, then the game listed at 16:00 on another channel.
      game('beIN SPORTS 2', at(14), { stop: at(18) }),
      game('beIN SPORTS 4', at(16), { verified: true })
    ])
    expect(rows.every((row) => row.tag === 'scheduled')).toBe(true)
  })

  it('keeps a game a list of the games to be played names, though another channel showed it earlier', () => {
    const [, listed] = markReruns([game('beIN SPORTS 1', at(12)), game('ATV', at(18), { listed: true })])
    expect(listed?.tag).toBe('scheduled')
  })

  it('tells a replay already marked when its game aired, and never touches another game of a side', () => {
    const [, marked, other] = markReruns([
      game('beIN SPORTS 1', at(16)),
      game('beIN SPORTS 2', at(22), { tag: 'replay' }),
      match('Galatasaray', at(23), { away: 'Fenerbahçe' })
    ])
    expect(marked).toMatchObject({ tag: 'replay', airedAt: at(16) })
    expect(other?.tag).toBe('scheduled')
  })

  it('never takes another replay’s hour for the hour the game aired', () => {
    // Last weekend's game shown twice today: the first showing is a replay too.
    const twice = markReruns([game('Kuzey Sports 1', at(9), { tag: 'replay' }), game('Kuzey Sports 2', at(14), { tag: 'replay' })])
    expect(twice.map((row) => row.airedAt)).toEqual([undefined, undefined])
    // Unmarked, the second showing is a replay all the same.
    const [, unmarked] = markReruns([game('Kuzey Sports 1', at(9), { tag: 'replay' }), game('Kuzey Sports 2', at(14))])
    expect(unmarked?.tag).toBe('replay')
    expect(unmarked).not.toHaveProperty('airedAt')
    // One that knows when the game aired tells it, and so does the game itself.
    const [, , told] = markReruns([
      game('Kuzey Sports 1', at(9), { tag: 'replay' }),
      game('Kuzey Sports 1', at(12), { tag: 'replay', airedAt: at(1) }),
      game('Kuzey Sports 2', at(18), { tag: 'replay' })
    ])
    expect(told?.airedAt).toBe(at(1))
  })
})

describe('mergeSameGames', () => {
  const game = (channelId: number, channelName: string, start: number, more: Partial<Match> = {}): Match => ({
    ...match('Galatasaray', start, { away: 'Fenerbahçe', channelId, channelName }),
    ...more
  })

  it('lists a game two channels show once, on both, whichever way round and however close their slots open', () => {
    const merged = mergeSameGames([
      game(4, 'Sport TV 4', at(19, 45), { league: '' }),
      game(1, 'beIN SPORTS 1', at(20), { home: 'Fenerbahçe', away: 'Galatasaray SK', league: 'Süper Lig' }),
      match('Arsenal', at(20), { channelId: 9 })
    ])
    expect(merged).toHaveLength(2)
    expect(merged[0]).toMatchObject({ channelId: 4, start: at(19, 45), league: 'Süper Lig', alternatives: [{ channelId: 1, channelName: 'beIN SPORTS 1' }] })
    expect(merged[1]?.home).toBe('Arsenal')
  })

  it('lets the feed’s entry speak for the game: its kick-off, names, score and logos, every channel kept once', () => {
    const [merged] = mergeSameGames([
      game(7, 'TRT Spor', at(19, 50), { alternatives: [{ channelId: 8, channelName: 'TRT Spor HD' }] }),
      game(1, 'beIN SPORTS 1', at(20), {
        verified: true,
        home: 'Galatasaray',
        away: 'Fenerbahce',
        score: { home: '1', away: '0' },
        homeLogo: 'https://x/gs.png',
        alternatives: [{ channelId: 7, channelName: 'TRT Spor' }]
      }),
      game(5, 'S Sport', at(20), { listed: true, description: 'Derbi' })
    ])
    expect(merged).toMatchObject({
      channelId: 1,
      start: at(20),
      away: 'Fenerbahce',
      verified: true,
      listed: true,
      score: { home: '1', away: '0' },
      homeLogo: 'https://x/gs.png',
      description: 'Derbi'
    })
    expect(merged?.alternatives?.map((other) => other.channelId)).toEqual([7, 5, 8])
  })

  it('keeps apart a replay and the game, another sport’s game of the two clubs, and the same sides hours later', () => {
    const merged = mergeSameGames([
      game(1, 'beIN SPORTS 1', at(20), { tag: 'live', live: true }),
      game(2, 'beIN SPORTS 2', at(20, 10), { tag: 'replay' }),
      game(3, 'S Sport', at(20, 5), { sport: 'basketball', away: 'Fenerbahçe' }),
      game(4, 'beIN SPORTS 3', at(23))
    ])
    expect(merged.map((entry) => entry.channelId)).toEqual([1, 2, 3, 4])
  })

  it('takes a guide entry of no sport it names for the game of the other channel', () => {
    const merged = mergeSameGames([game(1, 'beIN SPORTS 1', at(20)), game(2, 'Arena Sport 1', at(20), { sport: 'other' })])
    expect(merged).toHaveLength(1)
    // Whichever leads, the game has the sport one of them names.
    const [named] = mergeSameGames([game(1, 'Kuzey Sports 1', at(20), { sport: 'other' }), game(2, 'Poyraz Spor', at(20, 5))])
    expect(named).toMatchObject({ channelId: 1, sport: 'football' })
  })

  it('leaves beIN SPORTS first among the merged channels to preferBroadcasts', () => {
    const channels = [
      { id: 4, name: 'PT: Sport TV 4', logo: null, country: 'PT' },
      { id: 1, name: 'TR: beIN SPORTS 1', logo: null, country: 'TR' },
      { id: 7, name: 'TR: TRT Spor', logo: null, country: 'TR' }
    ]
    const [merged] = preferBroadcasts(
      mergeSameGames([game(4, 'PT: Sport TV 4', at(20)), game(7, 'TR: TRT Spor', at(20)), game(1, 'TR: beIN SPORTS 1', at(20))]),
      channels
    )
    expect([merged?.channelId, ...(merged?.alternatives ?? []).map((other) => other.channelId)]).toEqual([1, 7, 4])
  })
})

describe('withCompetitions', () => {
  const channels = [
    { id: 1, name: 'AR: beIN SPORTS 1', group: 'ARABIC' },
    { id: 2, name: 'DE: Sky Sport Bundesliga 1', group: 'Sport Germany' },
    { id: 3, name: 'Arena Sport 1', group: 'YUGOSLAVIA' },
    { id: 4, name: 'TR: beIN SPORTS 1', group: 'TR | SPORTS' }
  ]
  const leagueOf = (league: string, more: Partial<Match> = {}): string =>
    withCompetitions([match('Galatasaray', at(20), { league, channelId: 4, ...more })], channels)[0]?.league ?? 'none'

  it('never names a channel’s category or the channel as the competition', () => {
    expect(leagueOf('ARABIC', { channelId: 1 })).toBe('')
    expect(leagueOf('Sport Germany', { channelId: 2 })).toBe('')
    expect(leagueOf('YUGOSLAVIA', { channelId: 3 })).toBe('')
    expect(leagueOf('TR | SPORTS')).toBe('')
    expect(leagueOf('SPORTS')).toBe('')
    expect(leagueOf('beIN SPORTS 1')).toBe('')
    // A copy of the channel in another category is the match's channel too.
    expect(leagueOf('YUGOSLAVIA', { alternatives: [{ channelId: 3, channelName: 'Arena Sport 1' }] })).toBe('')
  })

  it('never names a bare country, sport, broadcaster or broadcast word', () => {
    for (const label of ['TÜRKİYE', 'Germany', 'UK Sports', 'Futbol', 'Canlı', 'S Sport', 'DAZN EVENT 03', 'EX-YU', '[DE] Sport', 'Live HD']) expect(leagueOf(label)).toBe('')
  })

  it('keeps what a guide’s title names as the competition', () => {
    for (const label of ['SUPER LIG', 'Süper Lig', 'Serie A', 'Ligue 1', 'NBA', 'UEFA Avrupa Ligi', 'Türkiye Kupası', 'Premier League', 'FA Cup', 'World Cup', 'TFF 1. Lig', 'EPL 01'])
      expect(leagueOf(label)).toBe(label)
  })

  it('prefers the feed’s competition for a game the feed placed, and falls back to the guide’s', () => {
    const fixtures = [{ start: at(20), home: ['Galatasaray'], league: 'Süper Lig' }]
    const [placed, guideOnly, unnamed] = withCompetitions(
      [
        match('Galatasaray', at(20), { league: 'TR | SPORTS', channelId: 4, verified: true }),
        match('Arsenal', at(20), { league: 'Premier League', channelId: 2 }),
        match('Basel', at(20), { league: 'Sport Germany', channelId: 2, verified: true })
      ],
      channels,
      fixtures
    )
    expect(placed?.league).toBe('Süper Lig')
    expect(guideOnly?.league).toBe('Premier League')
    expect(unnamed?.league).toBe('')
  })

  it('names a replay of a game the feed knows by the game’s competition, found by when it aired', () => {
    const fixtures = [{ start: at(16), home: ['Galatasaray'], league: 'Süper Lig' }]
    const [replay, unknown] = withCompetitions(
      [
        match('Galatasaray', at(21), { league: 'TR | SPORTS', channelId: 4, tag: 'replay', airedAt: at(16) }),
        match('Galatasaray', at(22), { league: 'TR | SPORTS', channelId: 4, tag: 'replay', airedAt: at(12) })
      ],
      channels,
      fixtures
    )
    expect(replay?.league).toBe('Süper Lig')
    expect(unknown?.league).toBe('')
  })
})
