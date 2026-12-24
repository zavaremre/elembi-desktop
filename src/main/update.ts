import { app, BrowserWindow } from 'electron'
import electronUpdater from 'electron-updater'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { config } from './config'
import type { UpdateInfo } from '../shared/types'

/*
 * electron-updater is CommonJS; its named exports do not survive the ESM
 * import, the default export does.
 */
const { autoUpdater } = electronUpdater

/**
 * Keeps the app current.
 *
 * Where the package can replace itself — the signed macOS app, the Windows
 * installer, the AppImage — a newer release is downloaded in the background
 * and installed when the viewer restarts, or on the next quit if they never
 * do. Everywhere else — a .deb, the portable zip, a development run — the
 * viewer is told and the release page opens in the browser, as before.
 */

const RELEASES = 'https://api.github.com/repos/zavaremre/elembi-desktop/releases/latest'
const PAGE = 'https://github.com/zavaremre/elembi-desktop/releases/latest'
const TIMEOUT_MS = 8_000
/* Once a day is plenty for a release cadence measured in weeks. */
const RECHECK_MS = 24 * 3600_000
/* The name NSIS gives the uninstaller; a copy without one was unzipped, not installed. */
const UNINSTALLER = `Uninstall ${app.getName()}.exe`

let cached: { at: number; info: UpdateInfo | null } | null = null
/* What the updater is doing now, pushed to the window as it changes. */
let current: UpdateInfo | null = null
let wired = false

/** Compares two prerelease tags ("beta.1") identifier by identifier, as semver does. */
function comparePrerelease(a: string[], b: string[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const left = a[i]
    const right = b[i]
    if (left === undefined) return -1
    if (right === undefined) return 1
    if (left === right) continue
    const leftNumber = /^\d+$/.test(left) ? Number(left) : null
    const rightNumber = /^\d+$/.test(right) ? Number(right) : null
    if (leftNumber !== null && rightNumber !== null) return leftNumber - rightNumber
    /* A numeric identifier sorts before a word, as semver has it. */
    if (leftNumber !== null) return -1
    if (rightNumber !== null) return 1
    return left < right ? -1 : 1
  }
  return 0
}

/**
 * Compares two versions numerically, so 0.10.0 beats 0.9.0, and follows semver for a
 * prerelease: 0.13.0 beats 0.13.0-beta.1, which beats 0.12.1. Without that a beta copy would
 * never hear of its own final release. Exported to be testable.
 */
export function isNewer(candidate: string, current: string): boolean {
  const parse = (v: string): { core: number[]; pre: string[] } => {
    const [core = '', pre] = v.trim().replace(/^v/, '').split('+')[0].split(/-(.*)/s)
    return {
      core: core.split('.').map((n) => Number.parseInt(n, 10) || 0),
      pre: pre ? pre.split('.') : []
    }
  }
  const a = parse(candidate)
  const b = parse(current)
  for (let i = 0; i < Math.max(a.core.length, b.core.length); i++) {
    const left = a.core[i] ?? 0
    const right = b.core[i] ?? 0
    if (left !== right) return left > right
  }
  /* Same core: a release beats any prerelease of it. */
  if (a.pre.length === 0 || b.pre.length === 0) return a.pre.length === 0 && b.pre.length > 0
  return comparePrerelease(a.pre, b.pre) > 0
}

/** Whether this copy can replace itself, rather than only point at the download. */
function canSelfUpdate(): boolean {
  if (!app.isPackaged) return false
  if (process.platform === 'darwin') return true
  if (process.platform === 'win32') return existsSync(join(dirname(process.execPath), UNINSTALLER))
  /* Set by the AppImage runtime; a .deb belongs to the system's package manager. */
  if (process.platform === 'linux') return Boolean(process.env.APPIMAGE)
  return false
}

function publish(info: UpdateInfo | null): void {
  current = info
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send('update:status', info)
}

function wireUpdater(): void {
  if (wired) return
  wired = true
  autoUpdater.autoDownload = true
  /* Installed on the next quit when the viewer never presses restart. */
  autoUpdater.autoInstallOnAppQuit = true
  /* Its own logging is console output nobody reads; failures are handled below. */
  autoUpdater.logger = null
  autoUpdater.on('update-available', (info) => publish({ version: info.version, state: 'downloading', percent: 0, url: PAGE }))
  autoUpdater.on('download-progress', (progress) => {
    if (current) publish({ ...current, percent: Math.round(progress.percent) })
  })
  autoUpdater.on('update-downloaded', (info) => publish({ version: info.version, state: 'ready', percent: 100, url: PAGE }))
  /*
   * A download that fails — no network, a macOS app run from the disk image —
   * falls back to what every other copy gets: the news and the release page.
   */
  autoUpdater.on('error', (error) => {
    console.warn('[update] self-update failed, falling back to the release page:', error.message)
    if (current) publish({ ...current, state: 'notify', percent: 0 })
  })
}

/** Asks GitHub for the latest release; used where the app cannot install it itself. */
async function latestRelease(): Promise<UpdateInfo | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(RELEASES, {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json' }
    })
    if (!res.ok) throw new Error(String(res.status))
    const body = (await res.json()) as { tag_name?: string; draft?: boolean; prerelease?: boolean }
    const tag = body.tag_name
    return tag && !body.draft && !body.prerelease && isNewer(tag, app.getVersion())
      ? { version: tag.replace(/^v/, ''), state: 'notify', percent: 0, url: PAGE }
      : null
  } finally {
    clearTimeout(timer)
  }
}

export async function checkForUpdate(): Promise<UpdateInfo | null> {
  /*
   * A store copy is updated by its store. Pointing it at a download here would
   * install a second, unmanaged copy beside it, and the Mac App Store refuses
   * apps that update themselves outside it (guideline 2.4.5).
   */
  if (process.mas || process.windowsStore) return null
  /* Off means off: no request is made, so nothing reaches GitHub. */
  if (config().UPDATE_CHECK === '0') return null
  /* A download under way or finished is the answer until the restart. */
  if (current && current.state !== 'notify') return current
  if (cached && Date.now() - cached.at < RECHECK_MS) return cached.info

  try {
    if (canSelfUpdate()) {
      wireUpdater()
      const result = await autoUpdater.checkForUpdates()
      const version = result?.updateInfo.version
      const info: UpdateInfo | null =
        version && isNewer(version, app.getVersion())
          ? (current ?? { version, state: 'downloading', percent: 0, url: PAGE })
          : null
      cached = { at: Date.now(), info }
      return info
    }
    const info = await latestRelease()
    cached = { at: Date.now(), info }
    return info
  } catch {
    /*
     * A failed check is not worth a message. Not cached either, so a launch
     * with no network does not suppress the next one.
     */
    return null
  }
}

/** Whether the answer above came from a check that ran: null from checkForUpdate also stands for one that failed. */
export function isUpdateAnswerFresh(): boolean {
  return cached !== null && Date.now() - cached.at < RECHECK_MS
}

/** Restarts into the downloaded release; does nothing until one is ready. */
export function installUpdate(): boolean {
  if (current?.state !== 'ready') return false
  /* Silent on Windows, as the viewer already chose to restart; relaunch afterwards. */
  autoUpdater.quitAndInstall(true, true)
  return true
}
