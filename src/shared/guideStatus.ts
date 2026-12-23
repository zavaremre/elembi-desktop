/**
 * What the app says about the programme guide it keeps (xmltv.php, one download of a few megabytes). Read from what
 * is kept: showing it asks the panel nothing.
 */
export interface GuideStatus {
  /** When the kept guide was downloaded; null when there is none. */
  fetchedAt: number | null
  /** When its last programme ends: past, the provider's own guide is out of date. */
  endsAt: number | null
  /** The last download failed at this time; null when it did not. */
  failedAt: number | null
  /** From when a refresh may ask the panel again; null while it cannot (a refused password). */
  askableAt: number | null
  /** A download is under way, the viewer's own or one a page asked for. */
  isDownloading: boolean
}

/**
 * The least time between two guide downloads, whoever asks and however the last one ended. The guide is the panel's
 * heaviest answer and changes a few times a day: a button pressed again must not send it again.
 */
export const GUIDE_GAP_MS = 30 * 60_000

/** From when the guide may be asked for again: the gap after the last download or failure, and the line's own pause. */
export function guideAskableAt(kept: Pick<GuideStatus, 'fetchedAt' | 'failedAt'>, linePausedUntil: number | null): number | null {
  if (linePausedUntil === null) return null
  const triedAt = Math.max(kept.fetchedAt ?? 0, kept.failedAt ?? 0)
  return Math.max(triedAt === 0 ? 0 : triedAt + GUIDE_GAP_MS, linePausedUntil)
}

export function canAskGuide(askableAt: number | null, now: number): boolean {
  return askableAt !== null && now >= askableAt
}
