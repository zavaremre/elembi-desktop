import { useT } from '@/i18n'
import { PlayerButton } from './PlayerButton'

interface PlayerVolumeProps {
  /** 0–1. */
  volume: number
  isMuted: boolean
  onVolume: (volume: number) => void
  onToggleMute: () => void
}

export function PlayerVolume({ volume, isMuted, onVolume, onToggleMute }: PlayerVolumeProps): React.JSX.Element {
  const t = useT()
  const heard = isMuted ? 0 : volume

  return (
    <>
      <PlayerButton
        label={isMuted ? t('player.unmute') : t('player.mute')}
        icon={heard === 0 ? 'muted' : 'sound'}
        onClick={onToggleMute}
      />
      <input
        type="range"
        min={0}
        max={1}
        step={0.02}
        value={heard}
        aria-label={t('player.volume')}
        className="player-volume"
        style={{ '--fill': `${heard * 100}%` } as React.CSSProperties}
        onChange={(event) => onVolume(Number(event.target.value))}
      />
    </>
  )
}
