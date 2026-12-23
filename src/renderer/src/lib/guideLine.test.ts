import { describe, expect, it } from 'vitest'
import type { Translate } from '@shared/i18n'
import { guideLine } from './guideLine'

const t: Translate = (key, params) => (params?.time ? `${key} ${params.time}` : key)
const NOW = new Date(2026, 11, 23, 14, 0).getTime()
const HOUR = 3600_000
const kept = { fetchedAt: NOW - HOUR, endsAt: NOW + 30 * HOUR, failedAt: null, askableAt: NOW - HOUR / 2, isDownloading: false }

describe('guideLine', () => {
  it('gives the time of a current guide and offers a refresh', () => {
    expect(guideLine(kept, NOW, t)).toEqual({ value: 'time.today 13:00', note: 'set.guide.note', isCurrent: true, canRefresh: true })
  })

  it('says from when a young guide may be refreshed', () => {
    const line = guideLine({ ...kept, fetchedAt: NOW - 60_000, askableAt: NOW + HOUR / 2 }, NOW, t)
    expect(line).toMatchObject({ note: 'set.guide.fresh 14:30', isCurrent: true, canRefresh: false })
  })

  it('says so when the last try failed, keeping the older guide', () => {
    const line = guideLine({ ...kept, failedAt: NOW - 60_000, askableAt: NOW + HOUR / 2 }, NOW, t)
    expect(line).toMatchObject({ value: 'time.today 13:00', note: 'set.guide.failed 14:30', canRefresh: false })
  })

  it('tells a guide that has run out from one never downloaded', () => {
    expect(guideLine({ ...kept, endsAt: NOW }, NOW, t)).toMatchObject({ value: 'set.guide.stale', note: 'set.guide.staleNote', isCurrent: false, canRefresh: true })
    const none = { fetchedAt: null, endsAt: null, failedAt: null, isDownloading: false }
    expect(guideLine({ ...none, askableAt: 0 }, NOW, t)).toMatchObject({ value: 'set.guide.none', note: 'set.guide.note', canRefresh: true })
    expect(guideLine({ ...none, askableAt: NOW + HOUR }, NOW, t)).toMatchObject({ value: 'set.guide.none', note: 'set.guide.paused 15:00', canRefresh: false })
    expect(guideLine({ ...kept, askableAt: NOW + 60_000 }, NOW, t).note).toBe('set.guide.paused 14:01')
  })

  it('offers no second refresh while the guide is on its way', () => {
    expect(guideLine({ ...kept, isDownloading: true }, NOW, t)).toMatchObject({ value: 'set.guide.refreshing', canRefresh: false })
  })

  it('waits for new details on a refused password', () => {
    expect(guideLine({ ...kept, askableAt: null }, NOW, t)).toMatchObject({ note: 'set.guide.held', canRefresh: false })
  })
})
