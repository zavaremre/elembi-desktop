import { app, session } from 'electron'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { forgetArtwork } from './artwork'
import { stopCast } from './cast/session'
import { stopCastStream } from './cast/stream'
import { clearCatalog } from './catalog'
import { config, patchConfig } from './config'
import { clearCache } from './http'
import { releaseAccount } from './instanceLock'
import { forgetLine } from './line'
import { forgetLineAccount } from './lineAccount'
import { deleteLegacyData } from './migrate'
import { deleteSeriesInfo } from './seriesInfoCache'
import { store } from './store'
import { forgetBadges } from './teams'
import { stopHls } from './transcode'
import { deleteGuide } from './xmltv'
import { xtream } from './xtream'

/** Nothing writes these any more; versions before did, and an update left them where they were. */
const LEFTOVERS = ['vod-audio.json', 'subtitles']

function deleteLeftovers(): void {
  for (const name of LEFTOVERS) rmSync(join(app.getPath('userData'), name), { recursive: true, force: true })
}

/**
 * "Verilerini sil": the subscription and everything kept because of it. The language and the update choice stay, they
 * are the app's settings and say nothing about the viewer. Asks the panel nothing, and what still waits at its gate is
 * not sent once the subscription is gone.
 *
 * config.json is emptied and never deleted: without one the next launch takes the subscription over from the folder an
 * older version used (migrate.ts).
 *
 * True when everything went. A file that could not be deleted does not keep the others from going; the viewer is told
 * and can try again.
 */
export async function forgetEverything(): Promise<boolean> {
  const { XTREAM_HOST, XTREAM_USER } = config()
  const steps: [name: string, run: () => unknown][] = [
    ['streams', stopHls],
    ['cast stream', stopCastStream],
    ['cast', stopCast],
    /* Before the subscription goes: it reads that subscription's line. */
    ['line', () => forgetLine(XTREAM_HOST, XTREAM_USER)],
    /* Before the rest: whatever is still on its way is kept only for the saved subscription. */
    [
      'subscription',
      () => patchConfig({ XTREAM_HOST: '', XTREAM_USER: '', XTREAM_PASS: '', ADULT_CONFIRMED: '', WATCH_HISTORY: '1' })
    ],
    ['library', () => store.forgetEverything()],
    ['matches', () => xtream.resetGuideCache()],
    ['catalogue', clearCatalog],
    ['guide', deleteGuide],
    ['series', deleteSeriesInfo],
    ['artwork', forgetArtwork],
    ['crests', forgetBadges],
    ['account answer', forgetLineAccount],
    ['answers', () => clearCache()],
    ['leftovers', deleteLeftovers],
    ['older versions', deleteLegacyData],
    ['account lock', releaseAccount],
    ['images', () => session.defaultSession.clearCache()]
  ]
  let isComplete = true
  for (const [name, run] of steps) {
    try {
      await run()
    } catch (error) {
      isComplete = false
      console.warn(`[forget] ${name} not deleted:`, error instanceof Error ? error.message : error)
    }
  }
  return isComplete
}
