import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const userData = mkdtempSync(join(tmpdir(), 'elembi-catalog-'))
let account = 'http://one.example:8080|demo'

vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./config', () => ({ savedAccount: () => account }))

const { catalog, catalogTakenAt, clearCatalog, expireCatalog, forgetCatalogFailures, CATALOG_RETRY_AFTER_MS } = await import('./catalog')

const HOUR = 3600_000

describe('the saved catalogue', () => {
  beforeEach(() => {
    account = 'http://one.example:8080|demo'
    clearCatalog()
  })

  it('serves the saved copy to the subscription that saved it', async () => {
    await catalog('channels', HOUR, async () => ['one'])
    const load = vi.fn(async () => ['again'])
    expect(await catalog('channels', HOUR, load)).toEqual(['one'])
    expect(load).not.toHaveBeenCalled()
  })

  it("never serves another subscription's copy, not even when the panel cannot be reached", async () => {
    await catalog('channels', HOUR, async () => ['one'])
    account = 'http://two.example:8080|other'
    expect(await catalog('channels', HOUR, async () => ['two'])).toEqual(['two'])

    account = 'http://three.example:8080|third'
    await expect(
      catalog('channels', HOUR, async () => {
        throw new Error('unreachable')
      })
    ).rejects.toThrow('unreachable')
  })
})

describe('when the lists on screen were downloaded', () => {
  beforeEach(() => {
    account = 'http://one.example:8080|demo'
    clearCatalog()
    vi.useFakeTimers({ now: 10 * HOUR })
  })
  afterEach(() => vi.useRealTimers())

  it('says nothing before a list was read', () => {
    expect(catalogTakenAt()).toBeNull()
  })

  it('is the oldest of them, and moves on with a refresh', async () => {
    await catalog('channels', HOUR, async () => ['channel'])
    vi.setSystemTime(12 * HOUR)
    await catalog('vod', HOUR, async () => ['film'])
    expect(catalogTakenAt()).toBe(10 * HOUR)

    expireCatalog()
    await catalog('channels', HOUR, async () => ['channel'])
    await catalog('vod', HOUR, async () => ['film'])
    expect(catalogTakenAt()).toBe(12 * HOUR)
  })

  it('keeps the age of a saved copy shown because the panel did not answer', async () => {
    await catalog('channels', HOUR, async () => ['channel'])
    vi.setSystemTime(30 * HOUR)
    await catalog('channels', HOUR, async () => {
      throw new Error('unreachable')
    })
    expect(catalogTakenAt()).toBe(10 * HOUR)
  })

  it("does not pass another subscription's age for this one's", async () => {
    await catalog('channels', HOUR, async () => ['channel'])
    account = 'http://two.example:8080|other'
    expect(catalogTakenAt()).toBeNull()
  })
})

describe('asking the panel for a list', () => {
  beforeEach(() => {
    account = 'http://one.example:8080|demo'
    clearCatalog()
  })
  afterEach(() => vi.useRealTimers())

  const failing = () =>
    vi.fn(async (): Promise<string[]> => {
      throw new Error('cut')
    })

  it('shares one load between everyone asking at once', async () => {
    let finish: (value: string[]) => void = () => undefined
    const load = vi.fn(() => new Promise<string[]>((resolve) => (finish = resolve)))
    const home = catalog('vod', HOUR, load)
    const page = catalog('vod', HOUR, load)
    finish(['film'])
    expect(await Promise.all([home, page])).toEqual([['film'], ['film']])
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('does not ask again right after a failed load, and asks once its pause is over', async () => {
    vi.useFakeTimers()
    const load = failing()
    await expect(catalog('vod', HOUR, load)).rejects.toThrow('cut')
    await expect(catalog('vod', HOUR, load)).rejects.toThrow('cut')
    expect(load).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(CATALOG_RETRY_AFTER_MS)
    await expect(catalog('vod', HOUR, load)).rejects.toThrow('cut')
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('serves the saved copy meanwhile when there is one', async () => {
    vi.useFakeTimers()
    await catalog('series', HOUR, async () => ['old'])
    vi.advanceTimersByTime(2 * HOUR)
    const load = failing()
    expect(await catalog('series', HOUR, load)).toEqual(['old'])
    expect(await catalog('series', HOUR, load)).toEqual(['old'])
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('asks at once after a refresh or details the panel may now accept', async () => {
    const load = failing()
    await expect(catalog('channels', HOUR, load)).rejects.toThrow('cut')
    expireCatalog()
    await expect(catalog('channels', HOUR, load)).rejects.toThrow('cut')
    forgetCatalogFailures()
    await expect(catalog('channels', HOUR, load)).rejects.toThrow('cut')
    expect(load).toHaveBeenCalledTimes(3)
  })

  it("does not hold a new subscription back for the old one's failure", async () => {
    const load = failing()
    await expect(catalog('channels', HOUR, load)).rejects.toThrow('cut')
    account = 'http://two.example:8080|other'
    expect(await catalog('channels', HOUR, async () => ['two'])).toEqual(['two'])
  })
})

describe('a copy saved before copies said whose they were', () => {
  beforeEach(() => {
    account = 'http://one.example:8080|demo'
    clearCatalog()
  })
  afterEach(() => vi.useRealTimers())

  const path = (name: string): string => join(userData, `catalog-${name}.json`)
  const writeOld = (name: string, at: number, data: unknown): void => writeFileSync(path(name), JSON.stringify({ at, data }))

  it('is served to the saved subscription while fresh, without asking the panel', async () => {
    writeOld('vod', Date.now() - 60_000, ['old film'])
    const load = vi.fn(async () => ['new film'])
    expect(await catalog('vod', HOUR, load)).toEqual(['old film'])
    expect(load).not.toHaveBeenCalled()
    expect(JSON.parse(readFileSync(path('vod'), 'utf8')).account).toBe(account)
  })

  it('keeps its age, so an old one is refreshed once and still answers when the panel fails', async () => {
    writeOld('series', Date.now() - 11 * 24 * HOUR, ['old series'])
    const load = vi.fn(async (): Promise<string[]> => {
      throw new Error('reset')
    })
    expect(await catalog('series', HOUR, load)).toEqual(['old series'])
    expect(await catalog('series', HOUR, load)).toEqual(['old series'])
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('belongs to the subscription it was adopted by, not to the next one', async () => {
    writeOld('channels', Date.now(), ['old channel'])
    expect(await catalog('channels', HOUR, async () => ['x'])).toEqual(['old channel'])
    account = 'http://two.example:8080|other'
    expect(await catalog('channels', HOUR, async () => ['two'])).toEqual(['two'])
  })
})
