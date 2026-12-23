import { useT } from '@/i18n'
import { tc } from '@/lib/fmt'
import { PlayerButton } from './PlayerButton'
import { PlayerIcon } from './PlayerIcon'
import { PlayerSeekBar } from './PlayerSeekBar'
import type { Cast } from '@/hooks/useCast'

interface CastScreenProps {
  cast: Cast
  title: string
  sub?: string
  image?: string | null
  /** Ends the cast and plays on here from where the TV was. */
  onBackHere: () => void
}

const NUDGE_S = 10

/** What the player shows while a TV plays the title: where it plays, and the TV's controls. */
export function CastScreen({ cast, title, sub, image, onBackHere }: CastScreenProps): React.JSX.Element {
  const t = useT()
  const { status } = cast
  const device = status.device ?? ''
  const failed = status.state === 'error'
  const message = failed
    ? t('cast.failed')
    : status.state === 'ended'
      ? t('cast.ended')
      : status.state === 'connecting'
        ? t('cast.connecting', { device })
        : status.state === 'buffering'
          ? t('cast.buffering', { device })
          : status.state === 'paused'
            ? t('cast.pausedOn', { device })
            : t('cast.playingOn', { device })
  const controllable = status.state === 'playing' || status.state === 'paused' || status.state === 'buffering'
  const isPlaying = status.state === 'playing'

  return (
    <div className="absolute inset-0 z-10 grid place-items-center overflow-hidden bg-ink">
      {image ? <img src={image} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl" /> : null}
      <div className="relative flex w-[min(560px,86vw)] flex-col items-center text-center">
        <PlayerIcon name="cast" className={`size-11 ${failed ? 'text-live' : ''}`} />
        <p role="status" aria-live="polite" className="mt-4 text-14 font-medium text-tx2">
          {message}
        </p>
        <h2 className="mt-1 text-18 font-semibold">{title}</h2>
        {sub ? <p className="mt-0.5 text-14 text-tx2">{sub}</p> : null}
        {failed && status.error ? <p className="mt-3 max-w-[46ch] text-14 text-tx2">{status.error}</p> : null}

        {controllable && !status.live && status.duration > 0 ? (
          <div className="player-line mt-8 mb-0 w-full">
            <span className="player-time">{tc(status.position)}</span>
            <PlayerSeekBar time={status.position} duration={status.duration} buffered={0} onSeek={cast.seek} />
            <span className="player-time">{tc(status.duration)}</span>
          </div>
        ) : null}

        {controllable ? (
          <div className="mt-6 flex items-center gap-4">
            {!status.live ? (
              <PlayerButton label={t('player.back10')} icon="back10" iconClassName="size-6" onClick={() => cast.seek(status.position - NUDGE_S)} />
            ) : null}
            <button
              type="button"
              onClick={cast.toggle}
              aria-label={isPlaying ? t('player.pause') : t('common.play')}
              className="grid size-14 place-items-center rounded-full bg-white text-ink transition-opacity hover:opacity-90"
            >
              <PlayerIcon name={isPlaying ? 'pause' : 'play'} />
            </button>
            {!status.live ? (
              <PlayerButton
                label={t('player.forward10')}
                icon="forward10"
                iconClassName="size-6"
                onClick={() => cast.seek(status.position + NUDGE_S)}
              />
            ) : null}
          </div>
        ) : null}

        <button type="button" onClick={onBackHere} className="player-pill mt-8">
          {t('cast.backHere')}
        </button>
      </div>
    </div>
  )
}
