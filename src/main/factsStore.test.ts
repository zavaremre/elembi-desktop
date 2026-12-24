import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFactsStore, type FactsRow } from './factsStore'

let folder = ''
let file = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'elembi-facts-'))
  file = join(folder, 'title-facts.jsonl')
})
afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
  vi.restoreAllMocks()
})

const row = (tmdbId: number | null, more: Partial<FactsRow> = {}): FactsRow => ({
  tmdbId,
  genres: [18],
  year: 2001,
  popularity: 1,
  posters: { tr: null },
  at: 1000,
  ...more
})

const reopened = async (): Promise<ReturnType<typeof createFactsStore>> => {
  const store = createFactsStore(file)
  await store.load()
  return store
}

describe('createFactsStore', () => {
  it('starts empty without a file, and answers after a restart what was put before it', async () => {
    const store = await reopened()
    expect(store.get('vod|a|')).toBeUndefined()
    store.put('vod|a|', row(1))
    store.put('vod|b|', row(null))
    await store.flush()
    const again = await reopened()
    expect(again.get('vod|a|')).toEqual(row(1))
    expect(again.get('vod|b|')?.tmdbId).toBeNull()
  })

  it('appends what is new instead of writing the whole file again', async () => {
    const store = await reopened()
    store.put('vod|a|', row(1))
    await store.flush()
    const before = readFileSync(file, 'utf8')
    store.put('vod|b|', row(2))
    await store.flush()
    expect(readFileSync(file, 'utf8').startsWith(before)).toBe(true)
  })

  it('reads the last line of a key, and drops the older ones once they are most of the file', async () => {
    const store = await reopened()
    for (let id = 1; id <= 5; id += 1) store.put('vod|a|', row(id))
    await store.flush()
    const again = await reopened()
    expect(again.get('vod|a|')?.tmdbId).toBe(5)
    await again.flush()
    expect(readFileSync(file, 'utf8').trim().split('\n')).toHaveLength(1)
  })

  it('survives a last line cut off by a crash, and does not glue the next one to it', async () => {
    const store = await reopened()
    store.put('vod|a|', row(1))
    await store.flush()
    writeFileSync(file, `${readFileSync(file, 'utf8')}{"key":"vod|b|","tmdb`)
    const again = await reopened()
    expect(again.get('vod|a|')?.tmdbId).toBe(1)
    again.put('vod|c|', row(3))
    await again.flush()
    const last = await reopened()
    expect(last.get('vod|a|')?.tmdbId).toBe(1)
    expect(last.get('vod|c|')?.tmdbId).toBe(3)
  })

  it('skips a line that is not a row', async () => {
    writeFileSync(file, `null\n{"key":"vod|a|"}\n${JSON.stringify({ key: 'vod|b|', ...row(2) })}\n`)
    const store = await reopened()
    expect(store.get('vod|a|')).toBeUndefined()
    expect(store.get('vod|b|')?.tmdbId).toBe(2)
  })

  it('goes on in memory when the disk refuses', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const store = createFactsStore(join(folder, 'missing', 'title-facts.jsonl'))
    await store.load()
    store.put('vod|a|', row(1))
    await store.flush()
    expect(warn).toHaveBeenCalled()
    expect(store.get('vod|a|')?.tmdbId).toBe(1)
  })

  it('tells its listeners which key was kept', async () => {
    const store = await reopened()
    const listener = vi.fn()
    store.onPut(listener)
    store.put('vod|a|', row(1))
    expect(listener).toHaveBeenCalledWith('vod|a|')
    await store.flush()
  })

  it('is gone for good once destroyed: no file, no rows, and a lookup that ends later is not kept', async () => {
    const store = await reopened()
    store.put('vod|a|', row(1))
    await store.flush()
    store.put('vod|b|', row(2))
    await store.destroy()
    store.put('vod|c|', row(3))
    await store.flush()
    expect(store.get('vod|a|')).toBeUndefined()
    expect(store.get('vod|c|')).toBeUndefined()
    expect(existsSync(file)).toBe(false)
  })
})
