import { describe, expect, it } from 'vitest'
import { isNoticeGroup } from './channels'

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
