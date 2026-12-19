import { describe, expect, it } from 'vitest'
import { isNoticeGroup, shortChannelName } from './channels'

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
