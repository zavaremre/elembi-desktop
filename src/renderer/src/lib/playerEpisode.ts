import type { Translate } from '@/i18n'
import type { Progress } from '@shared/types'
import type { EpisodeTarget } from './episodes'
import { EPISODE_WATCHED } from './playTarget'
import { leftText } from './titleFacts'

export interface PlayerEpisodeView {
  /** "2. Mezuniyet", or "2. Bölüm" where nobody knows its name. */
  heading: string
  /** Under the name: seen, how much is left, or how long it is. */
  note: string | null
  /** How far the viewer is, 0–1. */
  share: number
  isWatched: boolean
}

/** What a card of the player's episode drawer says. */
export function playerEpisode(episode: EpisodeTarget, index: number, row: Progress | undefined, t: Translate): PlayerEpisodeView {
  const number = episode.episode ?? index + 1
  const share = row && row.duration > 0 ? Math.min(row.position / row.duration, 1) : 0
  const isWatched = share >= EPISODE_WATCHED

  const note = (): string | null => {
    if (isWatched) return t('player.watched')
    if (row && share > 0) return leftText(row.position, row.duration, t)
    return episode.length ?? null
  }

  return {
    heading: episode.name ? `${number}. ${episode.name}` : t('season.episode', { n: number }),
    note: note(),
    share,
    isWatched
  }
}
