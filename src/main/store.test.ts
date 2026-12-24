import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reminderKey } from '../shared/reminders'
import type { Favorite, Reminder, TitleReminder } from '../shared/types'

const userData = mkdtempSync(join(tmpdir(), 'elembi-store-'))
let account = 'http://one.example:8080|demo'
let isHistoryKept = true

vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./config', () => ({ savedAccount: () => account, keepsWatchHistory: () => isHistoryKept }))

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

describe('the titles watched to the end', () => {
  const row = (key: string, position: number) => ({ key, kind: 'vod' as const, id: 1, url: 'u', title: key, position, duration: 100 })

  it('lists them for a film series’ "Sıradaki", while progress keeps only the unfinished', () => {
    store.saveProgress(row('vod:1', 40))
    store.saveProgress(row('vod:2', 96))
    store.saveProgress(row('vod:3', 100))
    expect(store.finished().sort()).toEqual(['vod:2', 'vod:3'])
    expect(store.progress().map((entry) => entry.key)).toEqual(['vod:1'])
  })

  it('gives the same titles with their times, the last one first, for a series’ episodes', () => {
    store.saveProgress({ ...row('series:9', 98), kind: 'series' })
    const titles = store.finishedTitles()
    expect(titles.map((entry) => entry.key).sort()).toEqual(store.finished().sort())
    expect(titles[0].updated).toBeGreaterThanOrEqual(titles[titles.length - 1].updated)
    expect(titles[0]).not.toHaveProperty('markedByHand')
  })

  it('counts a title marked watched', () => {
    store.saveProgress(row('vod:4', 10))
    store.markWatched('vod:4')
    expect(store.finished()).toContain('vod:4')
  })
})

describe('the favourites', () => {
  const row = (key: string, added: number): Favorite => ({ key, kind: 'vod', id: added, title: key, image: null, added })
  const keys = (): string[] => store.favorites().map((favorite) => favorite.key)

  it('takes several rows out in one go, and puts them back where they were', () => {
    const rows = [row('vod:1', 1), row('tmdb-movie:9', 2), row('vod:3', 3)]
    store.changeFavorites({ remove: [], add: rows })
    expect(keys()).toEqual(['vod:3', 'tmdb-movie:9', 'vod:1'])
    store.changeFavorites({ remove: ['vod:1', 'tmdb-movie:9'], add: [] })
    expect(keys()).toEqual(['vod:3'])
    store.changeFavorites({ remove: [], add: rows.slice(0, 2) })
    expect(keys()).toEqual(['vod:3', 'tmdb-movie:9', 'vod:1'])
  })

  it('holds a row once, however often it is added', () => {
    store.changeFavorites({ remove: store.favorites().map((favorite) => favorite.key), add: [row('vod:1', 1)] })
    store.changeFavorites({ remove: [], add: [row('vod:1', 5)] })
    expect(keys()).toEqual(['vod:1'])
  })
})

describe('the reminders', () => {
  const HOUR = 3_600_000
  const NOON = Date.UTC(2026, 5, 1, 12)
  const row = (channelId: number, start: number): Reminder => ({
    channelId,
    channelName: `Kanal ${channelId}`,
    title: 'Göl Evi',
    start,
    stop: start + HOUR,
    remindAt: start - HOUR / 4
  })
  const film: TitleReminder = { kind: 'vod', id: 12, title: 'Kayıp Orman', image: null, at: NOON + 1.5 * HOUR }
  const keys = (): string[] => store.reminders().map(reminderKey)

  beforeEach(() => {
    account = 'http://one.example:8080|demo'
    vi.useFakeTimers()
    vi.setSystemTime(NOON)
  })
  afterEach(() => {
    vi.useRealTimers()
    isHistoryKept = true
  })

  it('are still there after a restart, the soonest first', async () => {
    store.changeReminders({ remove: [], add: [row(5, NOON + 2 * HOUR), row(4, NOON + HOUR)] })
    vi.resetModules()
    const { store: afterRestart } = await import('./store')
    expect(afterRestart.reminders()).toEqual([row(4, NOON + HOUR), row(5, NOON + 2 * HOUR)])
  })

  it('take a film among those already kept, once whatever its hour', async () => {
    store.changeReminders({ remove: [], add: [film] })
    store.changeReminders({ remove: [], add: [{ ...film, at: NOON + 3 * HOUR }] })
    store.changeReminders({ remove: [], add: [film] })
    vi.resetModules()
    const { store: afterRestart } = await import('./store')
    expect(afterRestart.reminders()).toEqual([row(4, NOON + HOUR), film, row(5, NOON + 2 * HOUR)])
  })

  it('leave when their programme is over', () => {
    vi.setSystemTime(NOON + 2 * HOUR)
    expect(keys()).toEqual(['title:vod:12', `5:${NOON + 2 * HOUR}`])
  })

  it('keep a film whose hour came while the app was closed, until it is taken off', () => {
    vi.setSystemTime(NOON + 72 * HOUR)
    expect(keys()).toEqual(['title:vod:12'])
    store.changeReminders({ remove: ['title:vod:12'], add: [] })
    expect(keys()).toEqual([])
  })

  it('belong to their own subscription, whose ids name other channels elsewhere', () => {
    account = 'http://two.example:8080|demo'
    expect(store.reminders()).toEqual([])
  })

  it('are not watch history: kept while it is off, and not cleared with it', () => {
    isHistoryKept = false
    store.changeReminders({ remove: [], add: [row(6, NOON + HOUR)] })
    store.clearHistory()
    expect(keys()).toContain(`6:${NOON + HOUR}`)
  })
})

describe('the searches', () => {
  const queries = (): string[] => store.searches().map((entry) => entry.query)
  const forget = (): void => void store.changeSearches({ remove: queries(), add: [] })

  beforeEach(() => {
    account = 'http://one.example:8080|demo'
    forget()
  })
  afterEach(() => {
    isHistoryKept = true
  })

  it('are still there after a restart, the latest first', async () => {
    store.changeSearches({ remove: [], add: [{ query: 'göl', at: 1 }] })
    store.changeSearches({ remove: [], add: [{ query: 'oda', at: 2 }] })
    vi.resetModules()
    const { store: afterRestart } = await import('./store')
    expect(afterRestart.searches().map((entry) => entry.query)).toEqual(['oda', 'göl'])
  })

  it('belong to their own subscription', () => {
    store.changeSearches({ remove: [], add: [{ query: 'göl', at: 1 }] })
    account = 'http://two.example:8080|demo'
    expect(queries()).toEqual([])
  })

  it('are not watch history: kept while it is off, and not cleared with it', () => {
    isHistoryKept = false
    store.changeSearches({ remove: [], add: [{ query: 'göl', at: 1 }] })
    store.clearHistory()
    expect(queries()).toEqual(['göl'])
  })
})

describe('the watch history', () => {
  const row = (key: string, position: number) => ({ key, kind: 'vod' as const, id: 1, url: 'u', title: key, position, duration: 100 })
  const titles = () => store.history().titles.map((entry) => entry.key)
  const channels = () => store.history().channels.map((entry) => entry.id)

  beforeEach(() => {
    account = 'http://history.example:8080|demo'
    isHistoryKept = true
    vi.useFakeTimers({ now: 1_000 })
    for (const key of store.finished()) store.forgetProgress(key)
    store.clearHistory()
    store.changeFavorites({ remove: store.favorites().map((favorite) => favorite.key), add: [] })
  })
  afterEach(() => {
    vi.useRealTimers()
    isHistoryKept = true
  })

  it('lists half-watched and finished titles, newest first, without the ones marked watched by hand', () => {
    for (const [at, key, position] of [[1, 'vod:half', 40], [2, 'vod:seen', 97], [3, 'vod:hand', 10]] as const) {
      vi.setSystemTime(at)
      store.saveProgress(row(key, position))
    }
    store.markWatched('vod:hand')
    expect(titles()).toEqual(['vod:seen', 'vod:half'])
  })

  it('goes back further than the three channels of the row on Home', () => {
    for (let id = 1; id <= 25; id++) {
      vi.setSystemTime(id)
      store.saveRecentChannel(id)
    }
    expect(channels()).toHaveLength(20)
    expect(channels().slice(0, 4)).toEqual([25, 24, 23, 22])
    expect(store.recentChannels()).toHaveLength(3)
    store.forgetRecentChannel(24)
    expect(channels()).toHaveLength(19)
  })

  it('clears what was watched and keeps favourites, subtitle offsets and hand-made marks', () => {
    store.saveProgress(row('vod:half', 40))
    store.saveProgress(row('vod:seen', 97))
    store.saveProgress(row('vod:hand', 10))
    store.markWatched('vod:hand')
    store.saveRecentChannel(7)
    store.changeFavorites({ remove: [], add: [{ key: 'vod:3', kind: 'vod', id: 3, title: 'Kept', image: null, added: 1 }] })
    store.saveSubtitleSync('vod:half', { delay: 2 })

    store.clearHistory()

    expect(store.progress()).toEqual([])
    expect(store.recentChannels()).toEqual([])
    expect(store.history()).toEqual({ titles: [], channels: [] })
    expect(store.finished()).toEqual(['vod:hand'])
    expect(store.favorites().map((favorite) => favorite.id)).toEqual([3])
    expect(store.subtitleSync('vod:half')).toEqual({ delay: 2 })
  })

  it('leaves the channels of another subscription alone when clearing', () => {
    store.saveRecentChannel(7)
    account = 'http://other.example:8080|demo'
    store.clearHistory()
    account = 'http://history.example:8080|demo'
    expect(channels()).toEqual([7])
  })

  it('counts a title finished again after it was marked by hand as watched, not marked', () => {
    store.saveProgress(row('vod:twice', 10))
    store.markWatched('vod:twice')
    store.saveProgress(row('vod:twice', 100))
    store.clearHistory()
    expect(store.finished()).toEqual([])
  })

  it('marks a film watched that was never played here, and forgets it when the mark is taken back', () => {
    const mark = { key: 'vod:new', kind: 'vod' as const, id: 9, title: 'Yeni', image: null, duration: 5400 }
    store.markWatched('vod:new')
    expect(store.finished()).toEqual([])
    expect(store.markWatched('vod:new', mark)).toEqual([])
    expect(store.finished()).toEqual(['vod:new'])
    expect(titles()).toEqual([])
    store.unmarkWatched('vod:new')
    expect(store.finished()).toEqual([])
  })

  it('gives a half-watched title its place back when the mark is taken back', () => {
    const mark = { key: 'vod:half', kind: 'vod' as const, id: 1, title: 'x', image: null, duration: 100 }
    store.saveProgress(row('vod:half', 40))
    expect(store.markWatched('vod:half', mark)).toEqual([])
    store.markWatched('vod:half', mark)
    expect(store.unmarkWatched('vod:half').map((entry) => [entry.key, entry.position])).toEqual([['vod:half', 40]])
    expect(store.finished()).toEqual([])
    expect(store.progress()[0]).not.toHaveProperty('positionBefore')
  })

  it('writes nothing while it is switched off, and shows nothing kept earlier', () => {
    store.saveProgress(row('vod:before', 40))
    store.saveProgress(row('vod:seen', 97))
    store.saveProgress(row('vod:hand', 10))
    store.markWatched('vod:hand')
    store.saveRecentChannel(7)

    isHistoryKept = false
    expect(store.saveProgress(row('vod:after', 50))).toEqual([])
    expect(store.saveProgress(row('vod:before', 99))).toEqual([])
    expect(store.saveRecentChannel(8)).toEqual([])
    expect(store.progress()).toEqual([])
    expect(store.recentChannels()).toEqual([])
    expect(store.history()).toEqual({ titles: [], channels: [] })
    expect(store.finished()).toEqual(['vod:hand'])

    isHistoryKept = true
    expect(store.progress().map((entry) => [entry.key, entry.position])).toEqual([['vod:before', 40]])
    expect(channels()).toEqual([7])
    expect(titles().sort()).toEqual(['vod:before', 'vod:seen'])
  })

  it('can be cleared while it is switched off', () => {
    store.saveProgress(row('vod:before', 40))
    store.saveRecentChannel(7)
    isHistoryKept = false
    store.clearHistory()
    isHistoryKept = true
    expect(store.history()).toEqual({ titles: [], channels: [] })
  })

  it('hands the interface a row without how it came to be finished', () => {
    store.saveProgress(row('vod:half', 40))
    expect(store.progress()[0]).not.toHaveProperty('markedByHand')
    expect(store.history().titles[0]).not.toHaveProperty('markedByHand')
  })
})

describe('everything forgotten', () => {
  it('empties the file and drops the place the closing player saves after it', () => {
    account = 'http://one.example:8080|demo'
    isHistoryKept = true
    const row = { key: 'vod:77', kind: 'vod' as const, id: 77, url: 'http://one.example/demo/secret/77.mkv', title: 'x', position: 5, duration: 100 }
    store.saveProgress(row)
    store.saveRecentChannel(77)
    account = '|'
    store.forgetEverything()
    expect(store.saveProgress({ ...row, position: 6 })).toEqual([])
    expect(store.saveRecentChannel(77)).toEqual([])
    const saved = readFileSync(join(userData, 'state.json'), 'utf8')
    expect(JSON.parse(saved)).toEqual({ progress: [], favorites: [], subtitleSync: {} })
    account = 'http://one.example:8080|demo'
    expect(store.progress()).toEqual([])
    expect(store.recentChannels()).toEqual([])
  })
})
