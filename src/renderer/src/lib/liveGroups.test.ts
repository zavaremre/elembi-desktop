import { describe, expect, it } from 'vitest'
import type { Channel } from '@shared/types'
import { FAVOURITES_KEY, RECENT_KEY, firstChannel, liveGroups, openGroup, sportChannelRow, type GroupLabels } from './liveGroups'

const channel = (id: number, name: string, group: string, adult = false): Channel => ({
  id,
  num: id,
  name,
  logo: null,
  group,
  epgId: null,
  country: null,
  url: `http://panel.test/${id}`,
  archive: false,
  ...(adult ? { adult } : {})
})

const COUNTRIES: Record<string, string> = { de: 'Almanya', gb: 'Birleşik Krallık', tr: 'Türkiye' }
const labels: GroupLabels = {
  favourites: 'Favorilerim',
  recent: 'Son izlenenler',
  sport: 'Spor',
  unnamed: 'Kanallar',
  country: (code) => COUNTRIES[code] ?? null
}

const CHANNELS = [
  channel(1, 'Deniz TV', '[TR] Ulusal'),
  channel(2, 'Deniz Spor', '[TR] Ulusal'),
  channel(3, 'Rüzgar Haber', '[TR] Haber'),
  channel(4, 'Saha 1', '[TR] Spor'),
  channel(5, 'Nord TV', 'DE | GENERAL'),
  channel(6, 'Nord Sport', 'DE | SPORTS'),
  channel(7, 'Isle One', 'GB | GENERAL'),
  channel(8, 'World Box', '[INT] Yabancı'),
  channel(9, 'Gece', 'Gece Kuşağı', true),
  channel(10, 'Hesap bilgisi', 'Duyuru'),
  channel(11, '#### ULUSAL ####', '[TR] Ulusal')
]

const build = (over: Partial<Parameters<typeof liveGroups>[0]> = {}): ReturnType<typeof liveGroups> =>
  liveGroups({ channels: CHANNELS, favouriteIds: new Set(), recentIds: [], hideAdult: true, labels, ...over })

const listed = (groups: readonly { title: string; channels: Channel[] }[]): [string, number[]][] =>
  groups.map((group) => [group.title, group.channels.map((item) => item.id)])

describe('liveGroups', () => {
  it("puts the home country's sport first, then its groups in the provider's order without their label", () => {
    expect(listed(build().home)).toEqual([
      ['Spor', [2, 4]],
      ['Ulusal', [1]],
      ['Haber', [3]],
      ['Gece Kuşağı', [9]]
    ])
  })

  it('opens the sport group on beIN SPORTS, wherever the provider lists it', () => {
    const { home } = build({ channels: [...CHANNELS, channel(12, 'beIN SPORTS 2 HD', '[TR] Spor'), channel(13, 'beIN SPORTS 1 HD', '[TR] Spor')] })
    expect(listed(home)[0]).toEqual(['Spor', [13, 12, 2, 4]])
  })

  it('gathers other countries under their name, sport included, and leaves a foreign group without a country its own', () => {
    expect(listed(build().foreign)).toEqual([
      ['Almanya', [5, 6]],
      ['Birleşik Krallık', [7]],
      ['[INT] Yabancı', [8]]
    ])
  })

  it('heads the list with favourites and with recent channels, newest first, and leaves out an empty one', () => {
    const { home } = build({ favouriteIds: new Set([7, 1]), recentIds: [5, 3, 999] })
    expect(listed(home.slice(0, 2))).toEqual([
      ['Favorilerim', [1, 7]],
      ['Son izlenenler', [5, 3]]
    ])
    expect(build().home.some((group) => group.key === FAVOURITES_KEY || group.key === RECENT_KEY)).toBe(false)
  })

  it('keeps an adult group behind its question and an adult channel out of every other list', () => {
    const mixed = [...CHANNELS, channel(12, 'Gece Spor', '[TR] Haber', true)]
    const { home } = build({ channels: mixed, favouriteIds: new Set([9, 12]), recentIds: [12, 9] })
    expect(home.map((group) => [group.title, group.isLocked])).toEqual([
      ['Spor', false],
      ['Ulusal', false],
      ['Haber', false],
      ['Gece Kuşağı', true]
    ])
    expect(home.filter((group) => !group.isLocked).flatMap((group) => group.channels).some((item) => item.adult)).toBe(false)
  })

  it('opens the adult group in place once confirmed, still apart from a country it is labelled with', () => {
    const { home, foreign } = build({ channels: [...CHANNELS, channel(13, 'Nacht', 'DE | NACHT', true)], hideAdult: false })
    expect(home.find((group) => group.title === 'Gece Kuşağı')?.isLocked).toBe(false)
    expect(listed(foreign)).toContainEqual(['DE | NACHT', [13]])
    expect(listed(foreign)).toContainEqual(['Almanya', [5, 6]])
  })

  it('keeps the whole names when two groups would read the same, and names a group without one', () => {
    const { home } = build({ channels: [channel(1, 'A', '[TR] Ulusal'), channel(2, 'B', 'Ulusal'), channel(3, 'C', '')] })
    expect(home.map((group) => group.title)).toEqual(['[TR] Ulusal', 'Ulusal', 'Kanallar'])
  })
})

describe('groups whose label the main process took off the name', () => {
  const labelled = (id: number, name: string, group: string, groupCountry?: string): Channel => ({
    ...channel(id, name, group),
    ...(groupCountry ? { groupCountry } : {})
  })
  const LINE = [
    { ...labelled(1, 'Deniz Genel', 'Genel'), country: 'DE' },
    labelled(2, 'Deniz TV', 'Ulusal', 'TR'),
    labelled(3, 'beIN SPORTS 1', 'Spor', 'TR'),
    labelled(4, 'Nord Sport', 'Spor', 'DE'),
    labelled(5, 'beIN SPORTS 1 HD', 'Arabic', 'AR'),
    labelled(6, 'Dunav Sport', 'Ex-Yu', 'YU')
  ]
  const abroad: GroupLabels = { ...labels, country: (code) => (code === 'ar' ? 'Arapça' : labels.country(code)) }

  it("keeps the home country's groups and files the others by country, even two of one name", () => {
    const { home, foreign } = build({ channels: LINE, labels: abroad })
    expect(listed(home)).toEqual([
      ['Spor', [3]],
      ['Genel', [1]],
      ['Ulusal', [2]]
    ])
    expect(listed(foreign)).toEqual([
      ['Almanya', [4]],
      ['Arapça', [5]],
      ['Ex-Yu', [6]]
    ])
  })

  it("leaves another country's channel of the same name out of the sport row", () => {
    expect(sportChannelRow(LINE).map((item) => item.id)).toEqual([3])
  })
})

describe('what the page opens on', () => {
  it('takes the channel watched last, listed in the group it is filed in', () => {
    const groups = build({ favouriteIds: new Set([1]), recentIds: [5, 1] })
    const first = firstChannel(groups)
    expect(first?.id).toBe(5)
    expect(openGroup(groups, null, first?.id ?? null)?.title).toBe('Almanya')
  })

  it("takes the first listed channel when nothing was watched, not the viewer's favourite", () => {
    const groups = build({ favouriteIds: new Set([7]) })
    expect(firstChannel(groups)?.id).toBe(2)
    expect(openGroup(groups, null, 2)?.title).toBe('Spor')
  })

  it('keeps the picked group while it is there and falls back when it is gone', () => {
    const groups = build({ recentIds: [3] })
    expect(openGroup(groups, RECENT_KEY, 3)?.key).toBe(RECENT_KEY)
    expect(openGroup(build(), RECENT_KEY, 3)?.title).toBe('Haber')
  })

  it('has nothing to open without channels', () => {
    const groups = build({ channels: [] })
    expect(firstChannel(groups)).toBeNull()
    expect(openGroup(groups, null, null)).toBeNull()
  })
})

describe('sportChannelRow', () => {
  it("takes the home country's sport channels, not another country's, a notice or an adult one", () => {
    expect(sportChannelRow([...CHANNELS, channel(12, 'Gece Spor', 'Gece Kuşağı', true)]).map((item) => item.id)).toEqual([2, 4])
  })

  it('shows a channel listed in several qualities once, as the copy the provider lists first', () => {
    const copies = [channel(1, 'TR: Saha 1 FHD', '[TR] Spor'), channel(2, 'TR: Saha 1 HD', '[TR] Spor'), channel(3, 'TR: Saha 2 HD', '[TR] Spor')]
    expect(sportChannelRow(copies).map((item) => item.id)).toEqual([1, 3])
  })

  it('starts with beIN SPORTS in the order of its numbers', () => {
    const bein = [channel(12, 'beIN SPORTS 3 HD', '[TR] Spor'), channel(13, 'beIN SPORTS 1 FHD', '[TR] Spor'), channel(14, 'beIN SPORTS 1 HD', '[TR] Spor')]
    expect(sportChannelRow([...CHANNELS, ...bein]).map((item) => item.id)).toEqual([13, 12, 2, 4])
  })
})
