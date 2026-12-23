import { useT } from '@/i18n'
import { PlayerButton } from './PlayerButton'

interface PlayerTopBarProps {
  title: string
  sub: string | null
  isLive: boolean
  isShown: boolean
  /** While a TV plays the title, its own screen names it. */
  hasTitle: boolean
  onMinimise: () => void
  onClose: () => void
}

/** What is playing, and the way out of the player. */
export function PlayerTopBar({ title, sub, isLive, isShown, hasTitle, onMinimise, onClose }: PlayerTopBarProps): React.JSX.Element {
  const t = useT()

  return (
    <div className={`player-top ${isShown ? '' : 'is-away'}`}>
      {hasTitle && (
        <div className="min-w-0">
          <h2 className="player-title">{title}</h2>
          {(isLive || sub) && (
            <p className="player-sub">
              {isLive && (
                <>
                  <span className="player-live-dot" />
                  <span className="font-semibold text-tx">{t('player.onAir')}</span>
                </>
              )}
              {isLive && sub && <span aria-hidden="true">·</span>}
              {sub && <span className="truncate">{sub}</span>}
            </p>
          )}
        </div>
      )}
      <div className="player-top-buttons nodrag">
        <PlayerButton label={t('player.mini')} icon="minimise" onClick={onMinimise} />
        <PlayerButton label={t('player.close')} icon="close" onClick={onClose} />
      </div>
    </div>
  )
}
