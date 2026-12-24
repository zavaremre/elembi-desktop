import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

const userData = mkdtempSync(join(tmpdir(), 'elembi-series-info-'))
let account = 'http://one.example:8080|demo'

vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./config', () => ({ savedAccount: () => account }))

const { cachedSeriesInfo, deleteSeriesInfo, forgetSeriesInfo, saveSeriesInfo, SERIES_INFO_TTL_MS } = await import('./seriesInfoCache')

describe('series info cache', () => {
  it('serves a saved answer for two days, then asks again', () => {
    saveSeriesInfo(7, [{ season: 1 }], 1_000)
    expect(cachedSeriesInfo(7, 1_000 + SERIES_INFO_TTL_MS - 1)).toEqual([{ season: 1 }])
    expect(cachedSeriesInfo(7, 1_000 + SERIES_INFO_TTL_MS)).toBeNull()
  })

  it('keeps it on disk for the next launch, filed under the subscription', () => {
    saveSeriesInfo(8, [{ season: 2 }], Date.now())
    const saved = JSON.parse(readFileSync(join(userData, 'series-info.json'), 'utf8'))
    expect(saved.account).toBe(account)
    expect(saved.rows['8'].data).toEqual([{ season: 2 }])
  })

  it("does not hand another subscription's series to a new one", () => {
    saveSeriesInfo(9, [{ season: 3 }], Date.now())
    account = 'http://two.example:8080|demo'
    expect(cachedSeriesInfo(9)).toBeNull()
    account = 'http://one.example:8080|demo'
  })

  it('forgets everything on refresh', () => {
    saveSeriesInfo(10, [{ season: 4 }], Date.now())
    forgetSeriesInfo()
    expect(cachedSeriesInfo(10)).toBeNull()
  })

  it('leaves no file once the subscription is deleted, not even for an answer that comes in after', () => {
    saveSeriesInfo(11, [{ season: 5 }], Date.now())
    account = '|'
    deleteSeriesInfo()
    saveSeriesInfo(12, [{ season: 6 }], Date.now())
    expect(existsSync(join(userData, 'series-info.json'))).toBe(false)
    account = 'http://one.example:8080|demo'
    expect(cachedSeriesInfo(11)).toBeNull()
  })
})
