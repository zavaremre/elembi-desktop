import { useEffect, useRef, useState } from 'react'
import { useT } from '@/i18n'
import { Art } from './Art'

interface NextEpisodeCardProps {
  title: string
  sub?: string
  image?: string | null
  seconds: number
  onPlay: () => void
  onCancel: () => void
}

/** Countdown to the next episode, the way a streaming app hands over. */
export function NextEpisodeCard({ title, sub, image, seconds, onPlay, onCancel }: NextEpisodeCardProps): React.JSX.Element {
  const t = useT()
  const [left, setLeft] = useState(seconds)
  /**
   * The ticker must not depend on the callback's identity: the player re-renders
   * several times a second, which would keep restarting the timer.
   */
  const playRef = useRef(onPlay)
  playRef.current = onPlay

  useEffect(() => {
    const timer = window.setInterval(() => setLeft((value) => value - 1), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (left <= 0) playRef.current()
  }, [left])

  return (
    <div className="player-next">
      <div className="w-[128px] shrink-0">
        <Art src={image ?? null} alt="" shape="still" flat className="rounded-[10px]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-12 font-semibold text-tx2 tabular-nums">
          {t('episode.nextIn', { n: Math.max(left, 0) })}
        </p>
        <p className="truncate text-14 font-semibold">{title}</p>
        {sub ? <p className="truncate text-12 text-tx2">{sub}</p> : null}
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={onPlay} className="player-pill is-main">
            {t('player.playNow')}
          </button>
          <button type="button" onClick={onCancel} className="player-pill">
            {t('player.cancel')}
          </button>
        </div>
      </div>
    </div>
  )
}
