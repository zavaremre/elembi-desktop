import type { PlayerEngine } from '@/hooks/usePlayerEngine'
import { useT } from '@/i18n'
import { PlayerMenu } from './PlayerMenu'
import { PlayerMenuOption } from './PlayerMenuOption'

interface PlayerSettingsMenuProps {
  engine: PlayerEngine
  speed: number
  onSpeed: (value: number) => void
  isLive: boolean
  showStats: boolean
  onShowStats: (value: boolean) => void
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2]

/** Quality and speed, read from the stream itself, and the technical read-out. */
export function PlayerSettingsMenu({
  engine,
  speed,
  onSpeed,
  isLive,
  showStats,
  onShowStats
}: PlayerSettingsMenuProps): React.JSX.Element {
  const t = useT()

  return (
    <PlayerMenu label={t('player.settings')}>
      {engine.levels.length > 1 && (
        <div role="radiogroup" aria-labelledby="player-quality" className="mb-3">
          <h3 id="player-quality" className="player-menu-head">
            {t('player.quality')}
          </h3>
          <PlayerMenuOption label={t('player.auto')} isChosen={engine.currentLevel === -1} onClick={() => engine.setLevel(-1)} />
          {[...engine.levels]
            .sort((a, b) => b.height - a.height)
            .map((level) => (
              <PlayerMenuOption
                key={level.index}
                label={`${level.height || '?'}p · ${Math.round(level.bitrate / 1000)} kbps`}
                isChosen={engine.currentLevel === level.index}
                onClick={() => engine.setLevel(level.index)}
              />
            ))}
        </div>
      )}

      {!isLive && (
        <div role="radiogroup" aria-labelledby="player-speed" className="mb-3">
          <h3 id="player-speed" className="player-menu-head">
            {t('player.speed')}
          </h3>
          <div className="player-speeds">
            {SPEEDS.map((value) => (
              <button key={value} type="button" role="radio" aria-checked={speed === value} onClick={() => onSpeed(value)}>
                {value.toLocaleString(t('locale'))}×
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={engine.levels.length > 1 || !isLive ? 'player-menu-section' : '-mt-2'}>
        <button type="button" className="player-option" onClick={() => onShowStats(!showStats)}>
          {showStats ? t('player.statsHide') : t('player.stats')}
        </button>
      </div>
    </PlayerMenu>
  )
}
