import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const userData = mkdtempSync(join(tmpdir(), 'elembi-store-'))
let account = 'http://one.example:8080|demo'

vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./config', () => ({ savedAccount: () => account }))

const { store } = await import('./store')

describe('the recent channels', () => {
  beforeEach(() => {
    account = 'http://one.example:8080|demo'
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps the last three, newest first, each once', () => {
    for (const [at, id] of [[1, 10], [2, 11], [3, 12], [4, 10], [5, 13]]) {
      vi.setSystemTime(at)
      store.saveRecentChannel(id)
    }
    expect(store.recentChannels().map((row) => row.id)).toEqual([13, 10, 12])
  })

  it('holds none for another subscription, whose ids name other channels', () => {
    store.saveRecentChannel(10)
    account = 'http://two.example:8080|demo'
    expect(store.recentChannels()).toEqual([])
  })
})
