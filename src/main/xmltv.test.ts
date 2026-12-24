import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const userData = mkdtempSync(join(tmpdir(), 'elembi-xmltv-'))
let account = 'http://one.example:8080|demo'
const fetched = vi.fn()
/* What the panel answers: null cuts the connection. */
let answer: string | null = null

vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./config', () => ({
  savedAccount: () => account,
  config: () => ({ XTREAM_HOST: 'http://one.example:8080', XTREAM_USER: 'demo', XTREAM_PASS: 'demo' })
}))
vi.mock('./ratelimit', () => ({ withProvider: (run: () => Promise<unknown>) => run() }))
vi.mock('./panelFetch', () => ({
  panelFetch: async () => {
    fetched()
    if (answer === null) throw new Error('reset')
    return { ok: true, text: async () => answer }
  },
  readPanelBody: (_url: URL, read: () => Promise<string>) => read()
}))

const { deleteGuide, guide, guideStatus, refreshGuide, resetGuide, settledGuideStatus } = await import('./xmltv')
const { GUIDE_GAP_MS } = await import('../shared/guideStatus')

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

describe("Settings' guide", () => {
  const free = (): number => 0
  const xml = '<programme start="20261223120000 +0000" stop="20261223130000 +0000" channel="news.tr"><title>News</title></programme>'

  beforeEach(() => {
    rmSync(path, { force: true })
    fetched.mockClear()
    answer = xml
    resetGuide()
  })
  afterEach(() => {
    vi.useRealTimers()
    answer = null
  })

  it('tells what is kept without asking the panel', async () => {
    expect(guideStatus(free)).toEqual({ fetchedAt: null, endsAt: null, failedAt: null, askableAt: 0, isDownloading: false })
    const at = Date.now() - HOUR
    writeFileSync(path, JSON.stringify({ at, account, channels: [['a', [entry]], ['b', [{ ...entry, stop: 9 }]]] }))
    expect(guideStatus(free)).toEqual({ fetchedAt: at, endsAt: 9, failedAt: null, askableAt: at + GUIDE_GAP_MS, isDownloading: false })
    expect(fetched).not.toHaveBeenCalled()
  })

  it('downloads a guide older than the gap, and only once however often it is pressed', async () => {
    writeFileSync(path, JSON.stringify({ at: Date.now() - HOUR, account, channels: [['news.tr', [entry]]] }))
    const [first] = await Promise.all([refreshGuide(free), refreshGuide(free), refreshGuide(free)])
    expect(first.endsAt).toBe(Date.UTC(2026, 11, 23, 13))
    await refreshGuide(free)
    expect(fetched).toHaveBeenCalledTimes(1)
  })

  it('leaves the panel alone for the gap after a failure, and keeps the old guide', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const at = Date.now() - HOUR
    writeFileSync(path, JSON.stringify({ at, account, channels: [['news.tr', [entry]]] }))
    answer = null
    const failed = await refreshGuide(free)
    expect(failed).toMatchObject({ fetchedAt: at, failedAt: Date.now(), askableAt: Date.now() + GUIDE_GAP_MS })
    await refreshGuide(free)
    expect(fetched).toHaveBeenCalledTimes(1)
    vi.setSystemTime(Date.now() + GUIDE_GAP_MS)
    answer = xml
    expect((await refreshGuide(free)).failedAt).toBeNull()
    expect(fetched).toHaveBeenCalledTimes(2)
  })

  it('says a download is under way, and waits for it when asked to', async () => {
    const page = guide()
    expect(guideStatus(free).isDownloading).toBe(true)
    expect(await settledGuideStatus(free)).toMatchObject({ isDownloading: false, failedAt: null, endsAt: Date.UTC(2026, 11, 23, 13) })
    await page
    expect(fetched).toHaveBeenCalledTimes(1)
  })

  it('sends nothing while the line is held', async () => {
    await refreshGuide(() => Date.now() + HOUR)
    expect((await refreshGuide(() => null)).askableAt).toBeNull()
    expect(fetched).not.toHaveBeenCalled()
  })
})

describe('a deleted subscription', () => {
  it('leaves no guide on disk, not even one that was still on its way', async () => {
    account = 'http://one.example:8080|demo'
    resetGuide()
    rmSync(path, { force: true })
    answer = '<?xml version="1.0"?><tv><channel id="one.tr"><display-name>One</display-name></channel></tv>'
    const coming = guide()
    account = '|'
    deleteGuide()
    await coming.catch(() => undefined)
    expect(existsSync(path)).toBe(false)
    answer = null
    account = 'http://one.example:8080|demo'
    resetGuide()
  })
})
