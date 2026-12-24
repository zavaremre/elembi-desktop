import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/* A profile as the app leaves it, on a made-up panel: whatever is fetched fails the test. */
const HOST = 'http://panel.example:8080'
const ACCOUNT = `${HOST}|viewer`
let userData = ''
const clearImages = vi.fn(async () => undefined)
const fetched = vi.fn(async () => {
  throw new Error('nothing may be asked')
})

vi.mock('electron', () => ({
  app: { isPackaged: false, getPath: () => userData, getAppPath: () => userData, getVersion: () => '0.0.0', on: () => undefined },
  safeStorage: { isEncryptionAvailable: () => false },
  session: { defaultSession: { clearCache: clearImages } }
}))

/* The streams of a player that never ran here; their modules look for the bundled ffmpeg beside Electron. */
vi.mock('./transcode', () => ({ stopHls: () => undefined }))
vi.mock('./cast/stream', () => ({ stopCastStream: () => undefined }))
vi.mock('./cast/session', () => ({ stopCast: async () => undefined }))

const write = (name: string, data: unknown): void => writeFileSync(join(userData, name), JSON.stringify(data))
const read = (name: string): string => readFileSync(join(userData, name), 'utf8')

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('fetch', fetched)
  fetched.mockClear()
  clearImages.mockClear()
  userData = mkdtempSync(join(tmpdir(), 'elembi-forget-'))
  write('config.json', {
    XTREAM_HOST: HOST,
    XTREAM_USER: 'viewer',
    XTREAM_PASS: 'secret',
    UI_LANG: 'en',
    UPDATE_CHECK: '0',
    ADULT_CONFIRMED: '1',
    WATCH_HISTORY: '0'
  })
  write('state.json', { progress: [{ key: 'vod:1', url: `${HOST}/movie/viewer/secret/1.mkv` }], favorites: [{ key: 'vod:1' }], subtitleSync: {} })
  for (const name of ['channels', 'vod', 'series']) write(`catalog-${name}.json`, { at: Date.now(), data: [], account: ACCOUNT })
  write('xmltv-cache.json', { at: Date.now(), account: ACCOUNT, channels: [] })
  write('series-info.json', { account: ACCOUNT, rows: {} })
  write('line-health.json', { account: ACCOUNT, health: { state: 'ok' } })
  write('title-facts.jsonl', {})
  write('artwork.json', {})
  write('team-crests.json', {})
  write('vod-audio.json', {})
  mkdirSync(join(userData, 'subtitles'))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('forgetEverything', () => {
  it('leaves only the language and the update choice, and asks nobody anything', async () => {
    const { forgetEverything } = await import('./forget')
    const { savedAccount } = await import('./config')
    expect(await forgetEverything()).toBe(true)

    expect(readdirSync(userData).sort()).toEqual(['config.json', 'state.json'])
    expect(JSON.parse(read('config.json'))).toMatchObject({
      XTREAM_HOST: '',
      XTREAM_USER: '',
      XTREAM_PASS: '',
      ADULT_CONFIRMED: '',
      WATCH_HISTORY: '1',
      UI_LANG: 'en',
      UPDATE_CHECK: '0'
    })
    expect(JSON.parse(read('state.json'))).toEqual({ progress: [], favorites: [], subtitleSync: {} })
    expect(savedAccount()).toBe('|')
    expect(clearImages).toHaveBeenCalledTimes(1)
    expect(fetched).not.toHaveBeenCalled()
  })

  it('stays deleted at the next launch', async () => {
    const { forgetEverything } = await import('./forget')
    await forgetEverything()
    vi.resetModules()
    const { savedAccount } = await import('./config')
    const { store } = await import('./store')
    expect(savedAccount()).toBe('|')
    expect(store.favorites()).toEqual([])
    expect(store.progress()).toEqual([])
  })

  it('says so when something could not be deleted, and deletes the rest all the same', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    clearImages.mockRejectedValueOnce(new Error('busy'))
    const { forgetEverything } = await import('./forget')
    expect(await forgetEverything()).toBe(false)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(existsSync(join(userData, 'catalog-channels.json'))).toBe(false)
    expect(read('config.json')).not.toContain('secret')
    /* The second try finds nothing in its way. */
    expect(await forgetEverything()).toBe(true)
  })
})
