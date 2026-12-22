import type { Progress, VodItem } from '@shared/types'

export interface VersionCard {
  id: number
  label: string
  sub: string
}

/**
 * What tells a title's copies apart: the category the provider files each under, else its file type. Copies the
 * provider files together say their own names too, which is all that is left to choose by.
 */
export function versionCards(versions: readonly VodItem[], unnamed: string): VersionCard[] {
  const cards = versions.map((version) => {
    const format = (version.containerExt ?? '').toUpperCase()
    const group = version.group.trim()
    return { id: version.id, name: version.name, format: group ? format : '', label: group || format || unnamed }
  })
  const used = new Map<string, number>()
  for (const { label } of cards) used.set(label, (used.get(label) ?? 0) + 1)
  return cards.map(({ id, name, format, label }) => ({
    id,
    label,
    sub: [used.get(label) === 1 ? '' : name, format].filter(Boolean).join(' · ')
  }))
}

/** Watched this far, a film counts as seen and starts from the beginning. */
const WATCHED_SHARE = 0.95

/** How far into a film's copy the viewer is, 0 to 1. */
export function watchedShare(film: VodItem | null, progress: readonly Progress[]): number {
  const row = film ? progress.find((entry) => entry.key === `vod:${film.id}`) : undefined
  return row && row.duration > 0 ? row.position / row.duration : 0
}

/** Whether Play carries on instead of starting over. */
export function isUnfinished(share: number): boolean {
  return share > 0 && share < WATCHED_SHARE
}

/**
 * The film's copy the viewer is in the middle of, the last one watched if there are several. The lists show one card
 * for all copies, so the copy behind the card need not be the one that was being watched.
 */
export function copyLeftOff(versions: readonly VodItem[], progress: readonly Progress[]): VodItem | null {
  const watchedAt = new Map(progress.map((row) => [row.key, row.updated]))
  const at = (film: VodItem): number => watchedAt.get(`vod:${film.id}`) ?? 0
  return (
    versions
      .filter((version) => version.kind === 'vod' && isUnfinished(watchedShare(version, progress)))
      .sort((a, b) => at(b) - at(a))
      .at(0) ?? null
  )
}
