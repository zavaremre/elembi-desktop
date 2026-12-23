import type { PlayerControls } from '@/hooks/usePlayerControls'
import { useT } from '@/i18n'
import { tc } from '@/lib/fmt'
import type { NowNext } from '@shared/types'
import { PlayerButton } from './PlayerButton'
import { PlayerLiveLine } from './PlayerLiveLine'
import { PlayerSeekBar } from './PlayerSeekBar'
import { PlayerVolume } from './PlayerVolume'

interface PlayerControlBarProps {
  controls: PlayerControls
  isLive: boolean
  isShown: boolean
  /** What a channel shows now, where its guide is known. */
  guide: NowNext | null
  /** The buttons at the end of the line. */
  children: React.ReactNode
}

const NUDGE_S = 10

/** One line across the picture, and the buttons under it. */
export function PlayerControlBar({ controls, isLive, isShown, guide, children }: PlayerControlBarProps): React.JSX.Element {
  const t = useT()
  // A remuxed file can run a moment past the length its header gives.
  const time = Math.min(controls.time, controls.duration)

  return (
    <div className={`player-foot ${isShown ? '' : 'is-away'}`}>
      {!isLive && controls.duration > 0 && (
        <div className="player-line">
          <span className="player-time">{tc(time)}</span>
          <PlayerSeekBar time={time} duration={controls.duration} buffered={controls.buffered} onSeek={controls.seek} />
          <span className="player-time">{tc(controls.duration)}</span>
        </div>
      )}
      {isLive && guide?.now && <PlayerLiveLine programme={guide.now} progress={guide.progress} />}

      <div className="player-row">
        <div className="player-buttons">
          <PlayerButton
            label={controls.playing ? t('player.pause') : t('common.play')}
            icon={controls.playing ? 'pause' : 'play'}
            iconClassName="size-[26px]"
            onClick={controls.toggle}
          />
          {!isLive && (
            <>
              <PlayerButton label={t('player.back10')} icon="back10" iconClassName="size-6" onClick={() => controls.nudge(-NUDGE_S)} />
              <PlayerButton label={t('player.forward10')} icon="forward10" iconClassName="size-6" onClick={() => controls.nudge(NUDGE_S)} />
            </>
          )}
          <PlayerVolume
            volume={controls.volume}
            isMuted={controls.muted}
            onVolume={controls.changeVolume}
            onToggleMute={controls.toggleMute}
          />
        </div>
        <div className="player-buttons">{children}</div>
      </div>
    </div>
  )
}
