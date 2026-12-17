import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const userData = mkdtempSync(join(tmpdir(), 'elembi-xmltv-'))
let account = 'http://one.example:8080|demo'
const fetched = vi.fn()

vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./config', () => ({
  savedAccount: () => account,
  config: () => ({ XTREAM_HOST: 'http://one.example:8080', XTREAM_USER: 'demo', XTREAM_PASS: 'demo' })
}))
vi.mock('./ratelimit', () => ({ withProvider: (run: () => Promise<unknown>) => run() }))
vi.mock('./panelFetch', () => ({
  panelFetch: async () => {
    fetched()
    throw new Error('reset')
  },
  readPanelBody: async () => ''
}))

const { guide, resetGuide } = await import('./xmltv')

const HOUR = 3600_000
const path = join(userData, 'xmltv-cache.json')
const entry = { title: 'News', description: '', start: 1, stop: 2 }

describe('a guide saved before the cache said whose it was', () => {
  beforeEach(() => {
    account = 'http://one.example:8080|demo'
    fetched.mockClear()
    resetGuide()
  })

  it('is adopted by the saved subscription and not downloaded again while fresh', async () => {
    writeFileSync(path, JSON.stringify({ at: Date.now() - HOUR, channels: [['news.tr', [entry]]] }))
    const read = await guide()
    expect(read.get('news.tr')).toEqual([entry])
    expect(fetched).not.toHaveBeenCalled()
    expect(JSON.parse(readFileSync(path, 'utf8')).account).toBe(account)
  })

  it('still answers when an old one fails to refresh', async () => {
    writeFileSync(path, JSON.stringify({ at: Date.now() - 11 * 24 * HOUR, channels: [['news.tr', [entry]]] }))
    expect((await guide()).get('news.tr')).toEqual([entry])
    expect((await guide()).get('news.tr')).toEqual([entry])
    expect(fetched).toHaveBeenCalledTimes(1)
  })

  it("is not another subscription's guide", async () => {
    writeFileSync(path, JSON.stringify({ at: Date.now(), account: 'http://two.example:8080|other', channels: [['x', [entry]]] }))
    await expect(guide()).rejects.toThrow('reset')
  })
})
