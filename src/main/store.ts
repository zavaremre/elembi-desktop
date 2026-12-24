import { app } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { NO_ACCOUNT } from './accountKey'
import { keepsWatchHistory, savedAccount } from './config'
import { isFinished } from '../shared/watched'
import { changedReminders, isAnyReminder, remindersToCome } from '../shared/reminders'
import { changedSearches, isSearchHistoryEntry } from '../shared/searchHistory'
import type {
  AnyReminder,
  Favorite,
  FavoritesChange,
  Progress,
  RecentChannel,
  RemindersChange,
  SearchHistoryChange,
  SearchHistoryEntry,
  SubtitleSync,
  WatchedMark,
  WatchHistory
} from '../shared/types'

/** A progress row as kept on disk. */
interface ProgressRow extends Progress {
  /** The viewer said they had seen it ("İzledim"), rather than playing it to the end. Older files do not say. */
  markedByHand?: boolean
  /** Where a title marked by hand had been left, so that taking the mark back gives the viewer their place again. */
  positionBefore?: number
}

interface Shape {
  progress: ProgressRow[]
  favorites: Favorite[]
  /**
   * Subtitle offset per title, for files loaded from disk. Worth keeping rather
   * than making the viewer find the same value again on every episode.
   */
  subtitleSync: Record<string, SubtitleSync>
  /** The last channels played and whose they are: another subscription's ids name other channels. */
  recentChannels?: { account: string; rows: RecentChannel[] }
  /** Matches, programmes, films and series to be reminded of, kept with their subscription for the same reason. */
  reminders?: { account: string; rows: AnyReminder[] }
  /** The last searches, kept with their subscription as on the phones: they are looked for in its catalogue. */
  searches?: { account: string; rows: SearchHistoryEntry[] }
}

/** As on the phones and TVs: the last three channels stand beside the half-watched titles. */
const RECENT_CHANNEL_LIMIT = 3

/** The watch history's own page goes back further than the row on Home. */
const CHANNEL_HISTORY_LIMIT = 20

/** How many titles are remembered, finished ones included. */
const PROGRESS_LIMIT = 60

/**
 * A finished mark the viewer made rather than the player. A row from before this was noted counts as one when it
 * sits on the very last second, where the menu puts it: a mark kept too long costs less than one lost.
 */
const isHandMarked = (row: ProgressRow): boolean => isFinished(row) && (row.markedByHand ?? row.position >= row.duration)

const newestFirst = (a: Progress, b: Progress): number => b.updated - a.updated

/** A row as the interface gets it: how it came to be finished stays in here. */
const toProgress = ({ markedByHand: _markedByHand, positionBefore: _positionBefore, ...row }: ProgressRow): Progress => row

/** The saved subscription's channels, newest first; a file from another build or line holds none. */
function savedChannels(): RecentChannel[] {
  const saved = read().recentChannels
  if (saved?.account !== savedAccount() || !Array.isArray(saved.rows)) return []
  return saved.rows.filter(isRecentChannel).sort((a, b) => b.at - a.at)
}

const isRecentChannel = (row: unknown): row is RecentChannel =>
  typeof row === 'object' &&
  row !== null &&
  Number.isInteger((row as RecentChannel).id) &&
  typeof (row as RecentChannel).at === 'number'

const file = (): string => join(app.getPath('userData'), 'state.json')
const emptyState = (): Shape => ({ progress: [], favorites: [], subtitleSync: {} })
let state: Shape | null = null

/**
 * What is played is written down while a history is kept and there is a subscription to play it from. The player saves
 * its place once more as it closes, which "Verilerini sil" makes it do: that row, whose address carries the password,
 * would otherwise land in the file just emptied.
 */
const isWatchingKept = (): boolean => keepsWatchHistory() && savedAccount() !== NO_ACCOUNT

function read(): Shape {
  if (state) return state
  state = existsSync(file()) ? (JSON.parse(readFileSync(file(), 'utf8')) as Shape) : emptyState()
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

/*
 * The watch history (progress, the recent channels and the finished marks the player makes) is written and read only
 * while the viewer keeps one (keepsWatchHistory). Switched off, what was stored earlier stays in the file until it is
 * cleared, and comes back when the history is switched on again. The gate is here so that no window has to ask.
 */
export const store = {
  progress(): Progress[] {
    if (!keepsWatchHistory()) return []
    return read()
      .progress.filter((row) => row.duration > 0 && !isFinished(row))
      .sort(newestFirst)
      .map(toProgress)
  },
  /**
   * Keys of the titles watched to the end ("vod:123"), which progress() leaves out of "Son izlediklerin". A film
   * page's series row reads them to put the next film first; only the last 60 titles played are kept, as above.
   * Without a watch history only the marks made by hand count.
   */
  finished(): string[] {
    const isCounted = keepsWatchHistory() ? isFinished : isHandMarked
    return read()
      .progress.filter(isCounted)
      .map((row) => row.key)
  },
  /**
   * The same titles with when they were watched, for a series' page: its episodes seen to the end have a check, and
   * Play goes on from the last one. progress() alone would show such an episode as never opened.
   */
  finishedTitles(): Progress[] {
    const isCounted = keepsWatchHistory() ? isFinished : isHandMarked
    return read().progress.filter(isCounted).sort(newestFirst).map(toProgress)
  },
  /** Everything watched, for its own page: exactly what clearHistory() removes. */
  history(): WatchHistory {
    if (!keepsWatchHistory()) return { titles: [], channels: [] }
    return {
      titles: read()
        .progress.filter((row) => row.duration > 0 && !isHandMarked(row))
        .sort(newestFirst)
        .map(toProgress),
      channels: savedChannels()
    }
  },
  /** Forgets the watch history, whether or not one is still being kept; titles marked watched by hand stay marked. */
  clearHistory(): void {
    const s = read()
    s.progress = s.progress.filter(isHandMarked)
    if (s.recentChannels?.account === savedAccount()) delete s.recentChannels
    write()
  },
  /** "Verilerini sil": favourites, history, reminders, searches and subtitle offsets, of every subscription. */
  forgetEverything(): void {
    state = emptyState()
    write()
  },
  saveProgress(p: Omit<Progress, 'updated'>): Progress[] {
    if (!isWatchingKept()) return []
    const s = read()
    const i = s.progress.findIndex((x) => x.key === p.key)
    const row: ProgressRow = { ...p, updated: Date.now(), markedByHand: false }
    if (i >= 0) s.progress[i] = row
    else s.progress.unshift(row)
    s.progress = s.progress.slice(0, PROGRESS_LIMIT)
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
  /**
   * Counts a title as seen to the end: it leaves the row and episode lists mark it watched. A title never played here
   * has no row to mark, so its page says what it is (`unplayed`); its stream address is not needed and not kept.
   */
  markWatched(key: string, unplayed?: WatchedMark): Progress[] {
    const s = read()
    const row = s.progress.find((x) => x.key === key)
    if (row && row.duration > 0) {
      if (!isFinished(row)) row.positionBefore = row.position
      row.position = row.duration
      row.markedByHand = true
      row.updated = Date.now()
      write()
    } else if (unplayed && unplayed.duration > 0) {
      const mark: ProgressRow = { ...unplayed, key, url: '', position: unplayed.duration, updated: Date.now(), markedByHand: true }
      s.progress = [mark, ...s.progress.filter((x) => x.key !== key)].slice(0, PROGRESS_LIMIT)
      write()
    }
    return this.progress()
  },
  /** Takes "watched" back: a title left half way before the mark is half way again, any other is forgotten. */
  unmarkWatched(key: string): Progress[] {
    const s = read()
    const row = s.progress.find((x) => x.key === key)
    if (!row?.positionBefore) return this.forgetProgress(key)
    row.position = row.positionBefore
    row.markedByHand = false
    delete row.positionBefore
    write()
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
  /** The last few, newest first, for the rows that show them. */
  recentChannels(): RecentChannel[] {
    return keepsWatchHistory() ? savedChannels().slice(0, RECENT_CHANNEL_LIMIT) : []
  },
  saveRecentChannel(id: number): RecentChannel[] {
    if (!isWatchingKept()) return []
    const s = read()
    const rows = [{ id, at: Date.now() }, ...savedChannels().filter((row) => row.id !== id)]
    s.recentChannels = { account: savedAccount(), rows: rows.slice(0, CHANNEL_HISTORY_LIMIT) }
    write()
    return this.recentChannels()
  },
  forgetRecentChannel(id: number): RecentChannel[] {
    const s = read()
    s.recentChannels = { account: savedAccount(), rows: savedChannels().filter((row) => row.id !== id) }
    write()
    return this.recentChannels()
  },
  /** Newest first: the shelf reads as what you just added. */
  favorites(): Favorite[] {
    return [...read().favorites].sort((a, b) => b.added - a.added)
  },
  /** The rows come with the time they were first saved, so that taking a click back puts them where they were. */
  changeFavorites({ remove, add }: FavoritesChange): Favorite[] {
    const s = read()
    const replaced = new Set([...remove, ...add.map((row) => row.key)])
    s.favorites = [...s.favorites.filter((row) => !replaced.has(row.key)), ...add]
    write()
    return this.favorites()
  },
  /** The saved subscription's reminders, the soonest first; one whose programme is over is not among them. */
  reminders(): AnyReminder[] {
    const saved = read().reminders
    if (saved?.account !== savedAccount() || !Array.isArray(saved.rows)) return []
    return remindersToCome(saved.rows.filter(isAnyReminder), Date.now())
  },
  /* Not watch history: a reminder is something the viewer asked for, so it is kept with the history switched off. */
  changeReminders(change: RemindersChange): AnyReminder[] {
    const s = read()
    s.reminders = { account: savedAccount(), rows: changedReminders(this.reminders(), change, Date.now()) }
    write()
    return s.reminders.rows
  },
  /** The saved subscription's searches, newest first. */
  searches(): SearchHistoryEntry[] {
    const saved = read().searches
    if (saved?.account !== savedAccount() || !Array.isArray(saved.rows)) return []
    return saved.rows.filter(isSearchHistoryEntry).sort((a, b) => b.at - a.at)
  },
  /* Not watch history either: clearHistory() promises to leave the searches, which have a "Temizle" of their own. */
  changeSearches(change: SearchHistoryChange): SearchHistoryEntry[] {
    const s = read()
    s.searches = { account: savedAccount(), rows: changedSearches(this.searches(), change) }
    write()
    return s.searches.rows
  }
}
