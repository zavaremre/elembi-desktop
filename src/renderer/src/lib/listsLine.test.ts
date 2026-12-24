import { describe, expect, it } from 'vitest'
import type { GuideStatus } from '@shared/guideStatus'
import { makeT } from '@shared/i18n'
import { listsLine } from './listsLine'

const t = makeT('tr')
const HOUR = 3_600_000
const NOW = new Date(2026, 5, 10, 18, 0).getTime()
const at = (hour: number, minute = 0): number => new Date(2026, 5, 10, hour, minute).getTime()

const guide: GuideStatus = { fetchedAt: NOW - HOUR, endsAt: NOW + 24 * HOUR, failedAt: null, askableAt: NOW - 1, isDownloading: false }
const base = { listedAt: at(13, 52), guide, isRefreshing: false }

describe('listsLine', () => {
  it('says when the lists were read, with the ending the time is spoken with', () => {
    expect(listsLine(base, NOW, t)).toBe('Bugün 13:52’de yenilendi')
    expect(listsLine({ ...base, listedAt: at(14) }, NOW, t)).toBe('Bugün 14:00’te yenilendi')
    expect(listsLine({ ...base, listedAt: at(10) }, NOW, t)).toBe('Bugün 10:00’da yenilendi')
    expect(listsLine({ ...base, listedAt: at(0) }, NOW, t)).toBe('Bugün 00:00’da yenilendi')
  })

  it('says nothing until it is known when they were read', () => {
    expect(listsLine({ ...base, listedAt: null }, NOW, t)).toBeNull()
  })

  it('says a refresh is under way, the lists’ own or the guide’s', () => {
    expect(listsLine({ ...base, isRefreshing: true }, NOW, t)).toBe('Yenileniyor…')
    expect(listsLine({ ...base, guide: { ...guide, isDownloading: true } }, NOW, t)).toBe('Yenileniyor…')
  })

  it('says so when the guide has run out, and only when there is one', () => {
    expect(listsLine({ ...base, guide: { ...guide, endsAt: NOW } }, NOW, t)).toBe('Yayın akışı güncel değil')
    expect(listsLine({ ...base, guide: { ...guide, endsAt: null } }, NOW, t)).toBe('Yayın akışı güncel değil')
    expect(listsLine({ ...base, guide: { ...guide, fetchedAt: null, endsAt: null } }, NOW, t)).toBe('Bugün 13:52’de yenilendi')
    expect(listsLine({ ...base, guide: null }, NOW, t)).toBe('Bugün 13:52’de yenilendi')
  })
})
