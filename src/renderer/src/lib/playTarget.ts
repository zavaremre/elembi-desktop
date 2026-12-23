import type { Progress } from '@shared/types'

/** Watched this far, an episode counts as seen and Play moves on to the next (core isWatched). */
export const EPISODE_WATCHED = 0.95

export interface PlayTarget {
  season: number
  /** Its place in the season's list. */
  index: number
  /** The viewer was in the series already: Play carries on rather than starts it. */
  resumed: boolean
}

interface TargetSeason {
  season: number
  episodes: readonly { id: number }[]
}

/** How far into each episode the viewer is (0 to 1), by the store's keys ("series:123"). */
export const watchedShares = (progress: readonly Progress[]): Map<string, number> =>
  new Map(progress.map((row) => [row.key, row.duration > 0 ? Math.min(row.position / row.duration, 1) : 0]))

/**
 * Where Play carries on, as core seriesPlayTarget: the episode watched last if unfinished, the one after it
 * if finished, else the first.
 */
export function playTarget(seasons: readonly TargetSeason[], progress: readonly Progress[]): PlayTarget | null {
  const ordered = [...seasons].sort((a, b) => a.season - b.season)
  const byKey = new Map(progress.map((row) => [row.key, row]))
  const watched = ordered
    .flatMap(({ season, episodes }) => episodes.map((episode, index) => ({ season, index, row: byKey.get(`series:${episode.id}`) })))
    .flatMap(({ row, ...place }) => (row ? [{ ...place, row }] : []))
  const last = watched.reduce<(typeof watched)[number] | null>((best, one) => (best && best.row.updated >= one.row.updated ? best : one), null)
  if (last) {
    const share = last.row.duration > 0 ? last.row.position / last.row.duration : 0
    if (share < EPISODE_WATCHED) return { season: last.season, index: last.index, resumed: true }
    const at = ordered.findIndex((season) => season.season === last.season)
    if (last.index + 1 < ordered[at].episodes.length) return { season: last.season, index: last.index + 1, resumed: true }
    const next = ordered.slice(at + 1).find((season) => season.episodes.length > 0)
    if (next) return { season: next.season, index: 0, resumed: true }
  }
  const first = ordered.find((season) => season.episodes.length > 0)
  return first ? { season: first.season, index: 0, resumed: false } : null
}
