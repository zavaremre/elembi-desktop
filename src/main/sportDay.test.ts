import { describe, expect, it } from 'vitest'

import type { Match } from '../shared/types'
import { markReruns } from './sportDay'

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
})
