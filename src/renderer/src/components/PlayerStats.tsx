import type { PlayerEngine } from '@/hooks/usePlayerEngine'
import { useT } from '@/i18n'

interface PlayerStatsProps {
  engine: PlayerEngine
}

/** The stream's numbers, for finding out why a picture stutters. */
export function PlayerStats({ engine }: PlayerStatsProps): React.JSX.Element {
  const t = useT()
  const { level, bitrate, buffer, dropped } = engine.stats

  return (
    <div className="player-stats">
      <div>{t('player.statsQuality', { level })}</div>
      {bitrate > 0 && <div>{t('player.bitrate', { n: Math.round(bitrate / 1000) })}</div>}
      <div>{t('player.buffer', { n: buffer.toLocaleString(t('locale'), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })}</div>
      <div>{t('player.dropped', { n: dropped })}</div>
      {engine.mode === 'remux' && <div>{t('audio.local')}</div>}
    </div>
  )
}
