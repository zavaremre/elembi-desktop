import { app } from 'electron'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { NO_ACCOUNT } from './accountKey'
import { savedAccount } from './config'

/*
 * get_series_info answers, kept on disk. A series page asks the panel once and a second visit, or the player
 * finding the next episode, reads the copy: browsing back and forth between series must not knock again. A new
 * episode shows up within two days, or at once after the refresh button.
 */
export const SERIES_INFO_TTL_MS = 2 * 24 * 3600_000
/* Enough for every series a viewer opens in a while; the oldest go first. */
const MAX_ENTRIES = 300

interface Entry<T> {
  at: number
  data: T
}

let cache: { account: string; rows: Record<string, Entry<unknown>> } | null = null
const file = (): string => join(app.getPath('userData'), 'series-info.json')

function rows(): Record<string, Entry<unknown>> {
  const account = savedAccount()
  if (cache?.account === account) return cache.rows
  try {
    const saved = existsSync(file())
      ? (JSON.parse(readFileSync(file(), 'utf8')) as { account?: string; rows?: Record<string, Entry<unknown>> })
      : null
    /* Ids are the panel's own: another subscription's rows name other series. */
    cache = { account, rows: saved?.account === account && saved.rows ? saved.rows : {} }
  } catch {
    cache = { account, rows: {} }
  }
  return cache.rows
}

function persist(): void {
  try {
    writeFileSync(file(), JSON.stringify({ account: savedAccount(), rows: rows() }))
  } catch (error) {
    /* The copy in memory still serves this run. */
    console.warn('[series-info] not saved:', error instanceof Error ? error.message : error)
  }
}

export function cachedSeriesInfo<T>(seriesId: number, now = Date.now()): T | null {
  const row = rows()[seriesId]
  return row && now - row.at < SERIES_INFO_TTL_MS ? (row.data as T) : null
}

export function saveSeriesInfo<T>(seriesId: number, data: T, now = Date.now()): void {
  /* An answer that was on its way when the subscription was deleted. */
  if (savedAccount() === NO_ACCOUNT) return
  const all = rows()
  all[seriesId] = { at: now, data }
  const ids = Object.keys(all)
  if (ids.length > MAX_ENTRIES) {
    ids.sort((a, b) => all[a].at - all[b].at)
    for (const id of ids.slice(0, ids.length - MAX_ENTRIES)) delete all[id]
  }
  persist()
}

/** The refresh button: the next series page reads the panel again. */
export function forgetSeriesInfo(): void {
  const all = rows()
  for (const id of Object.keys(all)) delete all[id]
  persist()
}

/** Deletes the file as well: it names the subscription the rows came from. */
export function deleteSeriesInfo(): void {
  cache = null
  rmSync(file(), { force: true })
}
