import { describe, expect, it } from 'vitest'
import type { Match } from '../shared/types'
import { broadcastTier, preferBroadcasts } from './broadcastOrder'

const channel = (id: number, name: string, country: string | null = null) => ({ id, name, logo: `logo-${id}`, country })

const match = (channelId: number, channelName: string, alternatives: { channelId: number; channelName: string }[]): Match => ({
  channelId,
  channelName,
  channelLogo: `logo-${channelId}`,
  league: 'Süper Lig',
  sport: 'football',
  home: 'Galatasaray',
  away: 'Fenerbahçe',
  start: 0,
  stop: 1,
  live: true,
  clock: null,
  tag: 'live',
  score: null,
  homeLogo: null,
  awayLogo: null,
  verified: true,
  description: null,
  alternatives
})

describe('broadcastTier', () => {
  it('puts the Turkish beIN SPORTS first, however the panel writes it', () => {
    for (const name of ['beIN SPORTS 1', 'TR: beIN SPORTS 1 ᴴᴰ', 'BEIN SPORT 2 FHD', 'beIN SPORTS MAX 1', 'BEIN 3 HD'])
      expect(broadcastTier(name, null)).toBe(0)
    expect(broadcastTier('beIN SPORTS 1', 'TR')).toBe(0)
  })

  it('counts other Turkish and untagged channels next', () => {
    for (const name of ['S Sport', 'TRT SPOR', 'A Spor', 'TR: Tivibu Spor 1', 'Exxen Spor 1']) expect(broadcastTier(name, null)).toBe(1)
    expect(broadcastTier('Sport TV 4', null)).toBe(1)
  })

  it('puts another country’s channels last, an Arabic beIN among them', () => {
    expect(broadcastTier('AR: beIN SPORTS 1', null)).toBe(2)
    expect(broadcastTier('beIN SPORTS 1', 'AR')).toBe(2)
    expect(broadcastTier('Sport TV 4', 'PT')).toBe(2)
    expect(broadcastTier('UK: Sky Sports Main Event', null)).toBe(2)
  })
})

describe('preferBroadcasts', () => {
  it('opens beIN SPORTS when Sport TV 4 came first', () => {
    const channels = [channel(4, 'Sport TV 4'), channel(1, 'beIN SPORTS 1')]
    const [out] = preferBroadcasts([match(4, 'Sport TV 4', [{ channelId: 1, channelName: 'beIN SPORTS 1' }])], channels)
    expect(out.channelId).toBe(1)
    expect(out.channelName).toBe('beIN SPORTS 1')
    expect(out.channelLogo).toBe('logo-1')
    expect(out.alternatives).toEqual([{ channelId: 4, channelName: 'Sport TV 4' }])
  })

  it('orders beIN, then Turkish, then foreign, keeping the matching’s order within each', () => {
    const channels = [
      channel(10, 'Sky Sports', 'UK'),
      channel(11, 'S Sport'),
      channel(12, 'beIN SPORTS 1 HD'),
      channel(13, 'beIN SPORTS 1', 'AR'),
      channel(14, 'beIN SPORTS 1 SD'),
      channel(15, 'TRT SPOR')
    ]
    const [out] = preferBroadcasts(
      [
        match(10, 'Sky Sports', [
          { channelId: 11, channelName: 'S Sport' },
          { channelId: 12, channelName: 'beIN SPORTS 1 HD' },
          { channelId: 13, channelName: 'beIN SPORTS 1' },
          { channelId: 14, channelName: 'beIN SPORTS 1 SD' },
          { channelId: 15, channelName: 'TRT SPOR' }
        ])
      ],
      channels
    )
    expect([out.channelId, ...(out.alternatives ?? []).map((other) => other.channelId)]).toEqual([12, 14, 11, 15, 10, 13])
  })

  it('leaves a match already in order, or on one channel, as it was', () => {
    const channels = [channel(1, 'beIN SPORTS 1'), channel(2, 'S Sport')]
    const ordered = match(1, 'beIN SPORTS 1', [{ channelId: 2, channelName: 'S Sport' }])
    const single = match(2, 'S Sport', [])
    const out = preferBroadcasts([ordered, single], channels)
    expect(out[0]).toBe(ordered)
    expect(out[1]).toBe(single)
  })
})
