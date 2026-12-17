import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const userData = mkdtempSync(join(tmpdir(), 'elembi-catalog-'))
let account = 'http://one.example:8080|demo'

vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./config', () => ({ savedAccount: () => account }))

const { catalog, clearCatalog, expireCatalog, forgetCatalogFailures, CATALOG_RETRY_AFTER_MS } = await import('./catalog')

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
