import { useT } from '@/i18n'
import { tc } from '@/lib/fmt'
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

  return (
    <div className="absolute inset-0 z-10 grid place-items-center overflow-hidden bg-ink">
      {image ? <img src={image} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl" /> : null}
      <div className="relative w-[min(560px,86vw)] text-center">
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={`mx-auto ${failed ? 'text-live' : 'text-acc'}`} aria-hidden="true">
          <path d="M2 16.1A5 5 0 0 1 5.9 20M2 12.05A9 9 0 0 1 9.95 20M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6" />
          <path d="M2 20h.01" />
        </svg>
        <p role="status" aria-live="polite" className="mono mt-4 text-[12px] tracking-[0.08em] text-tx2 uppercase">
          {message}
        </p>
        <h2 className="mt-2 font-disp text-[26px] leading-tight font-extrabold">{title}</h2>
        {sub ? <p className="mono mt-1 text-[12px] text-tx3">{sub}</p> : null}
        {failed && status.error ? <p className="mx-auto mt-3 max-w-[46ch] text-[13px] text-tx2">{status.error}</p> : null}

        {controllable && !status.live && status.duration > 0 ? (
          <div className="mt-8 text-left">
            <PlayerSeekBar time={status.position} duration={status.duration} buffered={0} onSeek={cast.seek} />
            <div className="mono -mt-1 text-right text-[11px] text-tx3">
              {tc(status.position)} / {tc(status.duration)}
            </div>
          </div>
        ) : null}

        <div className="mt-7 flex items-center justify-center gap-2.5">
          {controllable ? (
            <>
              {!status.live ? (
                <button
                  type="button"
                  onClick={() => cast.seek(status.position - 10)}
                  aria-label={t('player.back10')}
                  className="grid h-11 w-11 place-items-center rounded-full border border-white/18 bg-white/8 hover:bg-white/14"
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M11 5 6 9l5 4" />
                    <path d="M6 9h7a5 5 0 1 1 0 10H9" />
                  </svg>
                </button>
              ) : null}
              <button
                type="button"
                onClick={cast.toggle}
                aria-label={status.state === 'playing' ? t('player.pause') : t('common.play')}
                className="grid h-14 w-14 place-items-center rounded-full bg-tx text-ink hover:opacity-90"
              >
                {status.state === 'playing' ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                )}
              </button>
              {!status.live ? (
                <button
                  type="button"
                  onClick={() => cast.seek(status.position + 10)}
                  aria-label={t('player.forward10')}
                  className="grid h-11 w-11 place-items-center rounded-full border border-white/18 bg-white/8 hover:bg-white/14"
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="m13 5 5 4-5 4" />
                    <path d="M18 9h-7a5 5 0 1 0 0 10h4" />
                  </svg>
                </button>
              ) : null}
            </>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onBackHere}
          className="mt-6 rounded-[10px] border border-line bg-white/10 px-4 py-2 text-[13px] font-bold hover:bg-white/16"
        >
          {t('cast.backHere')}
        </button>
      </div>
    </div>
  )
}
