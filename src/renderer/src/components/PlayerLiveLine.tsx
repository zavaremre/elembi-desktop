import { useT } from '@/i18n'
import { clock } from '@/lib/fmt'
import type { EpgEntry } from '@shared/types'

interface PlayerLiveLineProps {
  programme: EpgEntry
  /** 0–1. */
  progress: number
}

/** How far the programme on air is. It has no knob: a live channel cannot be moved. */
export function PlayerLiveLine({ programme, progress }: PlayerLiveLineProps): React.JSX.Element {
  const t = useT()
  const percent = Math.round(progress * 100)

  return (
    <div className="player-line">
      <span className="player-time">{clock(programme.start)}</span>
      <div
        role="progressbar"
        aria-label={t('player.programme')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="relative h-5 min-w-0 flex-1"
      >
        <div className="player-track">
          <span style={{ width: `${percent}%` }} />
        </div>
      </div>
      <span className="player-time">{clock(programme.stop)}</span>
    </div>
  )
}
