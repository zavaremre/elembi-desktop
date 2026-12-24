import { describe, expect, it } from 'vitest'
import { beinSportsFirst, isNoticeGroup, isSportChannel, shortChannelName } from './channels'

describe('the provider notice group', () => {
  it('is a group named only for notices, however it is written', () => {
    for (const name of ['info', 'INFO', ' Info ', 'Bilgi', 'BİLGİLENDİRME', 'Duyurular', 'Announcements', 'notice', '#INFO#']) {
      expect(isNoticeGroup(name)).toBe(true)
    }
  })

  it('is not a channel group that only mentions it', () => {
    for (const name of ['INFO TV', 'TR: Haber', 'Bilgi Yarışması', 'Spor', '']) {
      expect(isNoticeGroup(name)).toBe(false)
    }
  })
})

describe('a channel’s short name', () => {
  it('drops the country prefix and the quality tags, keeping the channel', () => {
    expect(shortChannelName('beIN SPORTS 4 HD')).toBe('beIN SPORTS 4')
    expect(shortChannelName('TR: beIN SPORTS 1 FHD')).toBe('beIN SPORTS 1')
    expect(shortChannelName('Tivibu Spor HD')).toBe('Tivibu Spor')
    expect(shortChannelName('S Sport 2 HD (Yedek)')).toBe('S Sport 2')
    expect(shortChannelName('Sky Sport Bundesliga 1')).toBe('Sky Sport Bundesliga 1')
    expect(shortChannelName('HD')).toBe('HD')
  })
})

describe('sport channels with beIN SPORTS first', () => {
  const ordered = (...names: string[]): string[] => beinSportsFirst(names.map((name) => ({ name }))).map(({ name }) => name)

  it('puts beIN SPORTS first by its number, then its MAX and other channels, then the rest as the provider has them', () => {
    expect(
      ordered('Saha 2', 'beIN SPORTS HABER', 'beIN SPORTS MAX 2', 'TR: beIN SPORTS 3 FHD', 'Saha 1', 'beIN SPORTS MAX 1', 'BEIN SPORT 1HD', 'beIN SPORTS 2 HD')
    ).toEqual(['BEIN SPORT 1HD', 'beIN SPORTS 2 HD', 'TR: beIN SPORTS 3 FHD', 'beIN SPORTS MAX 1', 'beIN SPORTS MAX 2', 'beIN SPORTS HABER', 'Saha 2', 'Saha 1'])
  })

  it('reads beIN SPORTS without a number as the first one, and keeps the copies of one channel as listed', () => {
    expect(ordered('beIN SPORTS 2 HD', 'beIN SPORTS 1 SD', 'beIN SPORTS HD', 'beIN SPORTS 1 FHD')).toEqual([
      'beIN SPORTS 1 SD',
      'beIN SPORTS HD',
      'beIN SPORTS 1 FHD',
      'beIN SPORTS 2 HD'
    ])
  })

  it("leaves the broadcaster's film and series channels where they are", () => {
    expect(ordered('Saha 1', 'beIN MOVIES', 'beIN SERIES 1', 'beIN SPORTS 4')).toEqual(['beIN SPORTS 4', 'Saha 1', 'beIN MOVIES', 'beIN SERIES 1'])
  })
})

describe('isSportChannel', () => {
  it('takes a channel named or filed under sport', () => {
    expect(isSportChannel({ name: 'beIN SPORTS 1 HD', group: 'Ulusal' })).toBe(true)
    expect(isSportChannel({ name: 'beIN 3 FHD', group: 'Ulusal' })).toBe(true)
    expect(isSportChannel({ name: 'beIN HABER', group: 'Haber' })).toBe(true)
    expect(isSportChannel({ name: 'Saha 1', group: 'beIN' })).toBe(true)
    expect(isSportChannel({ name: 'Saha 1', group: 'Spor' })).toBe(true)
    expect(isSportChannel({ name: 'Deniz TV', group: 'Ulusal' })).toBe(false)
  })

  it("leaves the broadcaster's film, series and food channels in their own groups", () => {
    for (const name of ['beIN MOVIES PREMIERE', 'BEINMOVIES PREMIERE 2', 'beIN SERIES 1', 'BEIN GURME HD', 'BEIN IZ', 'BEiN BOX OFFiCE 1'])
      expect(isSportChannel({ name, group: 'Sinema' })).toBe(false)
  })
})
