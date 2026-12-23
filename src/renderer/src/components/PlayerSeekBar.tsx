import { useState } from 'react'
import { useT } from '@/i18n'
import { tc } from '@/lib/fmt'

interface PlayerSeekBarProps {
  time: number
  duration: number
  /** Absolute position, already including any remux offset. */
  buffered: number
  onSeek: (seconds: number) => void
}

/**
 * Seeking commits on release. A remux pipe restarts on every seek, so firing
 * per drag increment would relaunch ffmpeg dozens of times and never settle.
 */
export function PlayerSeekBar({ time, duration, buffered, onSeek }: PlayerSeekBarProps): React.JSX.Element {
  const t = useT()
  const [scrub, setScrub] = useState<number | null>(null)
  /** Position the pointer is over, so the time can be read without dragging. */
  const [hover, setHover] = useState<number | null>(null)
  const position = scrub ?? time
  /* While dragging, the handle is the thing being read, not the pointer. */
  const marker = scrub ?? hover
  const pct = (value: number): string => `${Math.min(100, Math.max(0, (value / duration) * 100))}%`

  const commit = (): void => {
    if (scrub === null) return
    onSeek(scrub)
    setScrub(null)
  }

  const track = (event: React.PointerEvent<HTMLDivElement>): void => {
    const box = event.currentTarget.getBoundingClientRect()
    if (box.width === 0) return
    const ratio = (event.clientX - box.left) / box.width
    setHover(Math.min(duration, Math.max(0, ratio * duration)))
  }

  return (
    <div className="player-seek" onPointerMove={track} onPointerLeave={() => setHover(null)}>
      <div className="player-track">
        <span className="is-buffered" style={{ width: pct(buffered) }} />
        <span style={{ width: pct(position) }} />
      </div>
      <span className="player-knob" style={{ left: pct(position) }} />
      {marker !== null && (
        <span className="player-seek-time" style={{ left: pct(marker) }}>
          {tc(marker)}
        </span>
      )}
      <input
        type="range"
        min={0}
        max={Math.max(1, Math.floor(duration))}
        step={1}
        value={Math.floor(position)}
        aria-label={t('player.position')}
        aria-valuetext={tc(position)}
        onChange={(e) => setScrub(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </div>
  )
}
