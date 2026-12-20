import { app } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { savedAccount } from './config'
import type { Favorite, Progress, RecentChannel, SubtitleSync } from '../shared/types'

interface Shape {
  progress: Progress[]
  favorites: Favorite[]
  /**
   * Subtitle offset per title, for files loaded from disk. Worth keeping rather
   * than making the viewer find the same value again on every episode.
   */
  subtitleSync: Record<string, SubtitleSync>
  /** The last channels played and whose they are: another subscription's ids name other channels. */
  recentChannels?: { account: string; rows: RecentChannel[] }
}

/** Watched this far, a title counts as seen to the end: it leaves progress() and joins finished(). */
const FINISHED_SHARE = 0.96

/** As on the phones and TVs: the last three channels stand beside the half-watched titles. */
const RECENT_CHANNEL_LIMIT = 3

const isRecentChannel = (row: unknown): row is RecentChannel =>
  typeof row === 'object' &&
  row !== null &&
  Number.isInteger((row as RecentChannel).id) &&
  typeof (row as RecentChannel).at === 'number'

const file = (): string => join(app.getPath('userData'), 'state.json')
let state: Shape | null = null

function read(): Shape {
  if (state) return state
  state = existsSync(file())
    ? (JSON.parse(readFileSync(file(), 'utf8')) as Shape)
    : { progress: [], favorites: [], subtitleSync: {} }
  state.progress ??= []
  state.favorites ??= []
  state.subtitleSync ??= {}
  /*
   * Favourites were a flat list of ids, which cannot tell a TMDB film from a
   * provider one of the same number. Nothing ever wrote to it, but a file from
   * a build that did would arrive here, and dropping rows silently is worse
   * than losing an ordering.
   */
  state.favorites = state.favorites.filter(
    (row): row is Favorite => typeof row === 'object' && row !== null && typeof row.key === 'string'
  )
  return state
}

function write(): void {
  if (state) writeFileSync(file(), JSON.stringify(state, null, 2))
}

export const store = {
  progress(): Progress[] {
    return read()
      .progress.filter((p) => p.duration > 0 && p.position / p.duration < FINISHED_SHARE)
      .sort((a, b) => b.updated - a.updated)
  },
  /**
   * Keys of the titles watched to the end ("vod:123"), which progress() leaves out of "Son izlediklerin". A film
   * page's series row reads them to put the next film first; only the last 60 titles played are kept, as above.
   */
  finished(): string[] {
    return read()
      .progress.filter((p) => p.duration > 0 && p.position / p.duration >= FINISHED_SHARE)
      .map((p) => p.key)
  },
  saveProgress(p: Omit<Progress, 'updated'>): Progress[] {
    const s = read()
    const i = s.progress.findIndex((x) => x.key === p.key)
    const row: Progress = { ...p, updated: Date.now() }
    if (i >= 0) s.progress[i] = row
    else s.progress.unshift(row)
    s.progress = s.progress.slice(0, 60)
    write()
    return this.progress()
  },
  /** Takes a title out of "Son izlediklerin"; it starts from the beginning next time. */
  forgetProgress(key: string): Progress[] {
    const s = read()
    s.progress = s.progress.filter((row) => row.key !== key)
    write()
    return this.progress()
  },
  /** Counts a title as seen to the end: it leaves the row and episode lists mark it watched. */
  markWatched(key: string): Progress[] {
    const s = read()
    const row = s.progress.find((x) => x.key === key)
    if (row && row.duration > 0) {
      row.position = row.duration
      row.updated = Date.now()
      write()
    }
    return this.progress()
  },
  subtitleSync(key: string): SubtitleSync {
    return read().subtitleSync[key] ?? { delay: 0 }
  },
  saveSubtitleSync(key: string, sync: SubtitleSync): void {
    const s = read()
    /* A title back at zero is dropped rather than stored as a no-op. */
    if (sync.delay === 0) delete s.subtitleSync[key]
    else s.subtitleSync[key] = { delay: sync.delay }
    write()
  },
  /** Newest first, and only the saved subscription's: a file from another build or line holds none. */
  recentChannels(): RecentChannel[] {
    const saved = read().recentChannels
    if (saved?.account !== savedAccount() || !Array.isArray(saved.rows)) return []
    return saved.rows.filter(isRecentChannel).sort((a, b) => b.at - a.at)
  },
  saveRecentChannel(id: number): RecentChannel[] {
    const s = read()
    const rows = [{ id, at: Date.now() }, ...this.recentChannels().filter((row) => row.id !== id)]
    s.recentChannels = { account: savedAccount(), rows: rows.slice(0, RECENT_CHANNEL_LIMIT) }
    write()
    return this.recentChannels()
  },
  forgetRecentChannel(id: number): RecentChannel[] {
    const s = read()
    s.recentChannels = { account: savedAccount(), rows: this.recentChannels().filter((row) => row.id !== id) }
    write()
    return this.recentChannels()
  },
  /** Newest first: the shelf reads as what you just added. */
  favorites(): Favorite[] {
    return [...read().favorites].sort((a, b) => b.added - a.added)
  },
  toggleFavorite(row: Omit<Favorite, 'added'>): Favorite[] {
    const s = read()
    const i = s.favorites.findIndex((x) => x.key === row.key)
    if (i >= 0) s.favorites.splice(i, 1)
    else s.favorites.push({ ...row, added: Date.now() })
    write()
    return this.favorites()
  }
}
