import { app } from 'electron'
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'

/**
 * Carries the app's own files over from the folder the previous name used.
 *
 * Electron derives userData from the product name, so renaming the app points
 * it at an empty directory: the subscription, the catalogue and the viewer's
 * favourites would all appear to have vanished. Only this app's files are
 * moved — Chromium's caches live in the same folder, run to hundreds of
 * megabytes, and rebuild themselves.
 */

const LEGACY_NAMES = ['akis', 'Akış']

/** Written by this app, as opposed to by Chromium. */
const OWN_FILES = [
  'config.json',
  'state.json',
  'catalog-channels.json',
  'catalog-vod.json',
  'catalog-series.json',
  'vod-audio.json',
  'xmltv-cache.json'
]
const OWN_DIRS = ['subtitles']

export function migrateUserData(): void {
  /*
   * Only the installed app inherits the old folders. A development build has a profile of its own
   * (devProfilePath) and must start empty: copying the old folder in gave a test build the real
   * subscription, and it logged in to the real panel (2026-12-19).
   */
  if (!app.isPackaged) return
  const dir = app.getPath('userData')
  /* A config already here means this folder has been used; leave it alone. */
  if (existsSync(join(dir, 'config.json'))) return

  const parent = dirname(dir)
  const legacy = LEGACY_NAMES.map((name) => join(parent, name)).find(
    (path) => path !== dir && existsSync(join(path, 'config.json'))
  )
  if (!legacy) return

  mkdirSync(dir, { recursive: true })
  let moved = 0
  for (const name of OWN_FILES) {
    const from = join(legacy, name)
    if (!existsSync(from)) continue
    copyFileSync(from, join(dir, name))
    moved++
  }
  for (const name of OWN_DIRS) {
    const from = join(legacy, name)
    if (!existsSync(from) || readdirSync(from).length === 0) continue
    cpSync(from, join(dir, name), { recursive: true })
    moved++
  }
  /* Copied rather than moved: if anything here is wrong the old folder is
     still whole, and it costs a few megabytes to keep that option. */
  process.stdout.write(`  taşındı: ${moved} öğe, ${legacy} → ${dir}\n`)
}

/**
 * "Verilerini sil" for the old folders: migrateUserData copied out of them and left them whole, so the subscription,
 * from before the password was sealed, and the history would still be on this computer. Only this app's own files go,
 * and only where the installed app looks for them.
 */
export function deleteLegacyData(): void {
  if (!app.isPackaged) return
  const dir = app.getPath('userData')
  for (const path of LEGACY_NAMES.map((name) => join(dirname(dir), name))) {
    if (path === dir) continue
    for (const name of [...OWN_FILES, ...OWN_DIRS]) rmSync(join(path, name), { recursive: true, force: true })
  }
}

/**
 * The profile folder a development build uses instead of the installed app's, or null to keep Electron's. A
 * packaged build, an explicit --user-data-dir and ELEMBI_SHARED_PROFILE=1 all keep it.
 */
export function devProfilePath(options: {
  packaged: boolean
  explicitDir: boolean
  shared: boolean
  appData: string
  name: string
}): string | null {
  if (options.packaged || options.explicitDir || options.shared) return null
  return join(options.appData, `${options.name} (dev)`)
}
