import { app } from 'electron'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { config, savedAccount } from './config'
import { decodeXmlText, parseXmltvTime } from './fixtures'
import type { EpgEntry } from '../shared/types'
import { canAskGuide, GUIDE_GAP_MS, guideAskableAt, type GuideStatus } from '../shared/guideStatus'
import { withProvider } from './ratelimit'
import { describeStatus, ProviderError, statusDetail, statusKind } from './httperror'
import { panelFetch, readPanelBody } from './panelFetch'

const PROGRAMME_RE = /<programme\s+start="([^"]+)"\s+stop="([^"]+)"\s+channel="([^"]*)"[^>]*>([\s\S]*?)<\/programme>/g
const TITLE_RE = /<title[^>]*>([\s\S]*?)<\/title>/
const DESC_RE = /<desc[^>]*>([\s\S]*?)<\/desc>/
const TTL_MS = 3 * 3600_000
const FETCH_TIMEOUT_MS = 90_000

type Guide = Map<string, EpgEntry[]>

interface Cached {
  at: number
  guide: Guide
  /** Whose guide it is: another subscription's channels have other guide ids, so its guide matches none of them. */
  account: string
}

let memory: Cached | null = null
/* The download under way and whose guide it is: one started before a change of subscription is not the new one's. */
let loading: { account: string; guide: Promise<Guide> } | null = null
/* The last failed download: the panel is not asked again before GUIDE_GAP_MS. Every page asks for the guide, and each ask was a new 2 MB request. */
let failure: { at: number; error: Error } | null = null

const diskPath = (): string => join(app.getPath('userData'), 'xmltv-cache.json')

function parse(xml: string): Guide {
  const guide: Guide = new Map()
  PROGRAMME_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = PROGRAMME_RE.exec(xml))) {
    const [, rawStart, rawStop, channelId, body] = match
    const title = TITLE_RE.exec(body)?.[1]
    if (!channelId || !title) continue
    const entry: EpgEntry = {
      title: decodeXmlText(title),
      description: decodeXmlText(DESC_RE.exec(body)?.[1] ?? ''),
      start: parseXmltvTime(rawStart),
      stop: parseXmltvTime(rawStop)
    }
    if (!entry.start || !entry.stop) continue
    const list = guide.get(channelId)
    if (list) list.push(entry)
    else guide.set(channelId, [entry])
  }
  for (const list of guide.values()) list.sort((a, b) => a.start - b.start)
  return guide
}

function readDisk(): Cached | null {
  try {
    if (!existsSync(diskPath())) return null
    const raw = JSON.parse(readFileSync(diskPath(), 'utf8')) as { at: number; account?: string; channels: [string, EpgEntry[]][] }
    if (typeof raw?.at !== 'number' || !Array.isArray(raw.channels)) return null
    /* A guide kept for another subscription is not this one's. */
    if (raw.account !== undefined && raw.account !== savedAccount()) return null
    const cached: Cached = { at: raw.at, guide: new Map(raw.channels), account: savedAccount() }
    /* One from before the cache said whose it was (before 0.12.0) is adopted and stamped, keeping its age, as
       catalog.ts does: read as no guide, every launch downloaded it again while the panel refused. */
    if (raw.account === undefined) writeDisk(cached)
    return cached
  } catch {
    return null
  }
}

function writeDisk(cached: Cached): void {
  try {
    writeFileSync(diskPath(), JSON.stringify({ at: cached.at, account: cached.account, channels: [...cached.guide] }))
  } catch {
    /* a failed cache write must not break playback */
  }
}

async function download(): Promise<Guide> {
  const { XTREAM_HOST, XTREAM_USER, XTREAM_PASS } = config()
  const url = new URL('/xmltv.php', XTREAM_HOST)
  url.searchParams.set('username', XTREAM_USER)
  url.searchParams.set('password', XTREAM_PASS)

  /* The whole download holds the gate: ~2 MB, and nothing else should be asked of the panel meanwhile. */
  const body = await withProvider(async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
    try {
      const res = await panelFetch(url, { signal: controller.signal })
      if (!res.ok) {
        res.discard()
        throw new ProviderError(describeStatus(url.toString(), res.status, true), statusKind(res.status, false), false, statusDetail(url.toString(), res.status, true))
      }
      return await readPanelBody(url, () => res.text())
    } finally {
      clearTimeout(timer)
    }
  })
  return parse(body)
}

/** The saved subscription's guide as kept in memory or on disk, whatever its age; the disk was read before a download began. */
function keptGuide(): Cached | null {
  if (memory && memory.account !== savedAccount()) resetGuide()
  if (!memory && loading?.account !== savedAccount()) memory = readDisk()
  return memory
}

/**
 * This panel returns empty get_short_epg responses, so the guide comes from
 * xmltv.php: ~2 MB, parsed once and then cached in memory and on disk.
 * `before` runs ahead of a download only, never ahead of a guide already kept (xtream.ts passes the run's first login).
 */
export async function guide(before?: () => Promise<void>): Promise<Guide> {
  const kept = keptGuide()
  if (kept && Date.now() - kept.at < TTL_MS) return kept.guide
  if (loading?.account === savedAccount()) return loading.guide

  /* A recent failure: the old guide if there is one, else the same error, without asking the panel again. */
  if (failure && Date.now() - failure.at < GUIDE_GAP_MS) {
    if (kept) return kept.guide
    throw failure.error
  }

  return startDownload(before)
}

/** One download for everyone who asks while it runs; a failure answers with the guide kept before, if there is one. */
function startDownload(before?: () => Promise<void>): Promise<Guide> {
  const account = savedAccount()
  const fetching = (before ? before().then(download) : download())
    .then((fresh) => {
      /* Kept only while it is still the saved subscription's guide. */
      if (account !== savedAccount()) return fresh
      failure = null
      memory = { at: Date.now(), guide: fresh, account }
      writeDisk(memory)
      return fresh
    })
    .catch((e: unknown) => {
      /* Another subscription's failure must not hold the new one's guide back for half an hour. */
      if (account !== savedAccount()) throw e
      failure = { at: Date.now(), error: e instanceof Error ? e : new Error(String(e)) }
      if (memory) return memory.guide
      throw e
    })
    .finally(() => {
      if (loading?.guide === fetching) loading = null
    })
  loading = { account, guide: fetching }
  return fetching
}

/** Called on refresh and on a new subscription, which may answer where the last one failed. */
export function resetGuide(): void {
  memory = null
  failure = null
}

/** Deletes the kept guide; a download still under way is another subscription's by the time it ends, and not kept. */
export function deleteGuide(): void {
  resetGuide()
  rmSync(diskPath(), { force: true })
}

/** When the kept guide's last programme ends; its lists are in time order. */
function endOf(guide: Guide): number | null {
  let end: number | null = null
  for (const list of guide.values()) {
    const last = list.at(-1)
    if (last && (end === null || last.stop > end)) end = last.stop
  }
  return end
}

/**
 * The kept guide as Settings tells it. [linePausedUntil] is the line's own pause (0 for none, null while the panel may
 * not be asked at all).
 */
export function guideStatus(linePausedUntil: () => number | null): GuideStatus {
  const kept = keptGuide()
  const dates = { fetchedAt: kept?.at ?? null, failedAt: failure?.at ?? null }
  return {
    ...dates,
    endsAt: kept ? endOf(kept.guide) : null,
    askableAt: guideAskableAt(dates, linePausedUntil()),
    isDownloading: loading?.account === savedAccount()
  }
}

/** The same once a download under way has ended, however it ends. */
export async function settledGuideStatus(linePausedUntil: () => number | null): Promise<GuideStatus> {
  if (loading?.account === savedAccount()) await loading.guide.catch(() => undefined)
  return guideStatus(linePausedUntil)
}

/**
 * The viewer's own refresh: a download however young the guide is, but never within GUIDE_GAP_MS of the last one or
 * while the line is held, and never a second one beside a download under way.
 */
export async function refreshGuide(linePausedUntil: () => number | null, before?: () => Promise<void>): Promise<GuideStatus> {
  const status = await settledGuideStatus(linePausedUntil)
  if (!canAskGuide(status.askableAt, Date.now())) return status
  /* Looked at now, not in [status]: a press handled just before this one may have started it. */
  if (loading?.account !== savedAccount()) startDownload(before).catch(() => undefined)
  return settledGuideStatus(linePausedUntil)
}
