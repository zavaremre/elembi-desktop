import { useState } from 'react'
import { useT } from '@/i18n'
import { leftText } from '@/lib/titleFacts'
import { copyLeftOff, isUnfinished, watchedShare } from '@/lib/versions'
import type { Progress, VodItem } from '@shared/types'

export interface FilmCopy {
  /** The copy Play opens; null when the provider has none. */
  chosen: VodItem | null
  pick: (id: number) => void
  /** How far into it the viewer is, 0 to 1, while it is unfinished; null when Play starts it from the beginning. */
  share: number | null
  /** "1 sa 12 dk kaldı", with the share. */
  timeLeft: string | null
}

/** Which of a film's copies Play opens: the picked one, else the one left half way, else the page's own. */
export function useFilmCopy(versions: readonly VodItem[], own: VodItem | null, progress: readonly Progress[]): FilmCopy {
  const t = useT()
  const [picked, setPicked] = useState<number | null>(null)
  const chosen = versions.find((version) => version.id === picked) ?? copyLeftOff(versions, progress) ?? own
  const share = watchedShare(chosen, progress)
  if (!chosen || !isUnfinished(share)) return { chosen, pick: setPicked, share: null, timeLeft: null }
  const row = progress.find((entry) => entry.key === `vod:${chosen.id}`)
  return { chosen, pick: setPicked, share, timeLeft: row ? leftText(row.position, row.duration, t) : null }
}
