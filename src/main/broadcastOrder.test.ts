import { describe, expect, it } from 'vitest'
import type { Match } from '../shared/types'
import { broadcastTier, preferBroadcasts, withReplayTiers } from './broadcastOrder'
import { fillCountries } from './fixtures'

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

  it('opens the Turkish beIN over a Portuguese 4K copy (fake panel, Samsunspor - Gaziantep)', () => {
    const channels = [channel(1, 'PT: Sport TV 4 4K', 'pt'), channel(2, 'TR: beIN SPORTS 1 4K', 'tr'), channel(3, 'TR: TRT Spor FHD', 'tr')]
    const [out] = preferBroadcasts(
      [
        match(1, 'PT: Sport TV 4 4K', [
          { channelId: 2, channelName: 'TR: beIN SPORTS 1 4K' },
          { channelId: 3, channelName: 'TR: TRT Spor FHD' }
        ])
      ],
      channels
    )
    expect([out.channelId, ...(out.alternatives ?? []).map((other) => other.channelId)]).toEqual([2, 3, 1])
  })

  it('keeps a one-channel foreign group foreign after the catalogue fills countries in', () => {
    // As the catalogue stores them: names cleaned of their tag, the country beside them, mostly Turkish.
    const turkish = Array.from({ length: 5 }, (_, at) => ({ id: 100 + at, name: `Ulusal ${at}`, logo: null, group: 'Ulusal', country: 'TR' }))
    const catalogue = fillCountries([
      ...turkish,
      { id: 1, name: 'Sport TV 4 4K', logo: null, group: 'PT | SPORTS', country: 'PT' },
      { id: 2, name: 'beIN SPORTS 1 4K', logo: null, group: 'Spor', country: 'TR' },
      { id: 3, name: 'beIN SPORTS 1', logo: null, group: 'AR | SPORTS', country: 'AR' },
      { id: 4, name: 'TRT Spor FHD', logo: null, group: 'Spor', country: 'TR' }
    ])
    const [out] = preferBroadcasts(
      [
        match(1, 'Sport TV 4 4K', [
          { channelId: 3, channelName: 'beIN SPORTS 1' },
          { channelId: 2, channelName: 'beIN SPORTS 1 4K' },
          { channelId: 4, channelName: 'TRT Spor FHD' }
        ])
      ],
      catalogue
    )
    expect([out.channelId, ...(out.alternatives ?? []).map((other) => other.channelId)]).toEqual([2, 4, 1, 3])
  })
})

describe('withReplayTiers', () => {
  const channels = [channel(1, 'beIN SPORTS 1'), channel(2, 'beIN SPORTS 1', 'AR'), channel(3, 'S Sport')]

  it('says whose channel a replay is on, by the country the provider files it under', () => {
    const replays = [match(1, 'beIN SPORTS 1', []), match(2, 'beIN SPORTS 1', []), match(3, 'S Sport', [])].map((item): Match => ({ ...item, live: false, tag: 'replay' }))
    expect(withReplayTiers(replays, channels).map((item) => item.broadcast)).toEqual([0, 2, 1])
  })

  it('leaves the games themselves as they are', () => {
    const live = match(1, 'beIN SPORTS 1', [])
    expect(withReplayTiers([live], channels)[0]).toBe(live)
  })
})
