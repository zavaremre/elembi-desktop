import type { Progress, WatchedMark } from './types'

/** Watched this far, a title counts as seen to the end: only the credits are left. */
export const FINISHED_SHARE = 0.96

export const isFinished = ({ position, duration }: Pick<Progress, 'position' | 'duration'>): boolean =>
  duration > 0 && position / duration >= FINISHED_SHARE

/** What the window sent for a title marked watched is written to disk: anything else than a mark is refused. */
export function isWatchedMark(value: unknown): value is WatchedMark {
  if (typeof value !== 'object' || value === null) return false
  const mark = value as Partial<Record<keyof WatchedMark, unknown>>
  return (
    typeof mark.key === 'string' &&
    (mark.kind === 'vod' || mark.kind === 'series') &&
    Number.isInteger(mark.id) &&
    typeof mark.title === 'string' &&
    (mark.image === undefined || mark.image === null || typeof mark.image === 'string') &&
    typeof mark.duration === 'number' &&
    Number.isFinite(mark.duration) &&
    mark.duration > 0 &&
    (mark.adult === undefined || typeof mark.adult === 'boolean')
  )
}
