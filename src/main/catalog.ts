import { app } from 'electron'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { savedAccount } from './config'

/*
 * The catalogue is ~12k entries spread over three endpoints and it changes
 * slowly, so each one is kept on disk. Two things come out of that: a restart
 * no longer re-asks the panel for everything, and when the panel cannot be
 * reached the app still opens with the last catalogue it saw. Panels ban
 * addresses that poll them hard, which makes the saved copy the safer default
 * rather than a nicety.
 */
interface Row<T> {
  at: number
  data: T
  /** Whose catalogue it is: another subscription's streams and ids are not this one's. */
  account?: string
}

const NAMES = ['channels', 'vod', 'series'] as const
export type CatalogName = (typeof NAMES)[number]

const file = (name: CatalogName): string => join(app.getPath('userData'), `catalog-${name}.json`)

/** True while any catalogue on screen came from disk after a failed refresh. */
let servedStale = false
/**
 * Names whose saved copy should be ignored on the next read.
 *
 * A refresh used to delete the files outright, which defeated the point of
 * keeping them: the copy was gone before anyone knew whether the panel could be
 * reached, so an outage during a refresh left the app empty. Marking instead of
 * deleting means the network is tried and the old copy still answers if it
 * fails.
 */
const expired = new Set<CatalogName>()

/*
 * A load under way is shared, and a failed one is remembered for a while, as the guide's is (xmltv.ts). Home, the
 * page on screen and the status line all ask for the same lists at launch; when the first load failed, each of them
 * used to send the multi-megabyte list again within the same second, and again on every page change after.
 */
const loading = new Map<CatalogName, { account: string; data: Promise<unknown> }>()
const failures = new Map<CatalogName, { account: string; at: number; error: unknown }>()
/*
 * When each list on screen was downloaded, noted as it is read or fetched. The saved files run to megabytes, so
 * telling their age must not mean reading them again.
 */
const taken = new Map<CatalogName, { account: string; at: number }>()
/** As long as the line's own short pause (lineHealth.ts UNREACHABLE_PAUSE_MS). */
export const CATALOG_RETRY_AFTER_MS = 2 * 60_000

function read<T>(name: CatalogName): Row<T> | null {
  try {
    const path = file(name)
    if (!existsSync(path)) return null
    const row = JSON.parse(readFileSync(path, 'utf8')) as Row<T>
    if (!row || typeof row.at !== 'number' || row.data === undefined) return null
    /*
     * A copy from before copies said whose they were (written before 0.12.0) is the saved subscription's: it was
     * the only one then. It is adopted and stamped once, keeping its age, so it is refreshed on the usual schedule
     * and still answers when the panel cannot be reached. Read as no copy, it made every launch download the
     * whole catalogue again for as long as those downloads failed.
     */
    if (row.account === undefined) return adopt(name, row)
    /* Another subscription's copy is no copy of this one. */
    return row.account === savedAccount() ? row : null
  } catch {
    /* A corrupt cache is simply no cache. */
    return null
  }
}

function adopt<T>(name: CatalogName, row: Row<T>): Row<T> {
  const owned = { ...row, account: savedAccount() }
  try {
    writeFileSync(file(name), JSON.stringify(owned))
  } catch {
    /* Adopted for this launch; the next read adopts it again. */
  }
  return owned
}

/** Fresh copy wins; a refresh that throws falls back to the stale copy. */
export async function catalog<T>(name: CatalogName, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const row = read<T>(name)
  if (row) taken.set(name, { account: savedAccount(), at: row.at })
  const fresh = row && Date.now() - row.at < ttlMs && !expired.has(name)
  if (fresh) return row.data

  const account = savedAccount()
  const running = loading.get(name)
  if (running?.account === account) return running.data as Promise<T>

  /* A recent failure: the saved copy if there is one, else the same error, without asking the panel again. */
  const failed = failures.get(name)
  if (failed?.account === account && Date.now() - failed.at < CATALOG_RETRY_AFTER_MS) {
    if (!row) throw failed.error
    servedStale = true
    return row.data
  }

  const data = (async (): Promise<T> => {
    try {
      const fetched = await load()
      /* Kept only while it is still the saved subscription's catalogue. */
      if (account !== savedAccount()) return fetched
      const at = Date.now()
      taken.set(name, { account, at })
      try {
        writeFileSync(file(name), JSON.stringify({ at, data: fetched, account } satisfies Row<T>))
      } catch {
        /* A cache that cannot be written is still a successful fetch. */
      }
      expired.delete(name)
      failures.delete(name)
      servedStale = false
      return fetched
    } catch (error) {
      if (account === savedAccount()) failures.set(name, { account, at: Date.now(), error })
      if (!row) throw error
      servedStale = true
      return row.data
    }
  })().finally(() => {
    if (loading.get(name)?.data === data) loading.delete(name)
  })
  loading.set(name, { account, data })
  return data
}

/** Lets the next read ask the panel at once: a refresh, or details the panel may now accept. */
export function forgetCatalogFailures(): void {
  failures.clear()
}

export function catalogIsStale(): boolean {
  return servedStale
}

/** Age of the oldest saved catalogue, for telling the user how old the copy is. */
export function catalogSavedAt(): number | null {
  const times = NAMES.map((name) => read<unknown>(name)?.at).filter((at): at is number => typeof at === 'number')
  return times.length ? Math.min(...times) : null
}

/** The same age for the lists already handed out, told without reading a file: null before the first one. */
export function catalogTakenAt(): number | null {
  const account = savedAccount()
  const times = [...taken.values()].filter((entry) => entry.account === account).map((entry) => entry.at)
  return times.length ? Math.min(...times) : null
}

/**
 * Forces the next read to go to the panel while leaving the saved copy in place
 * as a fallback. This is what a refresh wants; deleting is not.
 */
export function expireCatalog(): void {
  for (const name of NAMES) expired.add(name)
  failures.clear()
}

/** Drops the saved copies for good. Only for forgetting a subscription. */
export function clearCatalog(): void {
  servedStale = false
  expired.clear()
  failures.clear()
  taken.clear()
  /* One that could not be deleted does not keep the others, and is not passed over either. */
  let failure: unknown = null
  for (const name of NAMES) {
    try {
      rmSync(file(name), { force: true })
    } catch (error) {
      failure ??= error
    }
  }
  if (failure) throw failure
}
