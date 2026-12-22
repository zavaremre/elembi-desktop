import type { Progress } from './types'

/** Watched this far, a title counts as seen to the end: only the credits are left. */
export const FINISHED_SHARE = 0.96

export const isFinished = ({ position, duration }: Pick<Progress, 'position' | 'duration'>): boolean =>
  duration > 0 && position / duration >= FINISHED_SHARE
