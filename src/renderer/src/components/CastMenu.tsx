import { useEffect } from 'react'
import { useT } from '@/i18n'
import type { Cast } from '@/hooks/useCast'
import type { CastDevice } from '@shared/types'
import { PlayerIcon } from './PlayerIcon'
import { PlayerMenu } from './PlayerMenu'

interface CastMenuProps {
  cast: Cast
  onPick: (device: CastDevice) => void
  onStop: () => void
}

/**
 * The TVs on this network, searched for when the menu opens. Searching costs nothing at the panel: it asks
 * the local network only.
 */
export function CastMenu({ cast, onPick, onStop }: CastMenuProps): React.JSX.Element {
  const t = useT()
  const { devices, search } = cast

  useEffect(() => {
    if (!cast.active) search()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <PlayerMenu label={t('cast.button')}>
      <h3 className="player-menu-head">{t('cast.button')}</h3>

      {cast.active ? (
        <button type="button" onClick={onStop} className="player-option">
          {t('cast.stop')}
        </button>
      ) : devices === null ? (
        <p role="status" className="px-3 py-2 text-14 text-tx2">
          {t('cast.searching')}
        </p>
      ) : cast.denied ? (
        <div className="px-3 pt-1 pb-2">
          <p className="text-14 text-tx2">{t('cast.denied')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void window.elembi.cast.openNetworkSettings().catch(() => undefined)} className="player-pill is-main">
              {t('cast.openSettings')}
            </button>
            <button type="button" onClick={search} className="player-pill">
              {t('cast.retry')}
            </button>
          </div>
        </div>
      ) : devices.length === 0 ? (
        <div className="px-3 pt-1 pb-2">
          <p className="text-14 text-tx2">{t('cast.none')}</p>
          <button type="button" onClick={search} className="player-pill mt-3">
            {t('cast.retry')}
          </button>
        </div>
      ) : (
        <ul>
          {devices.map((device) => (
            <li key={device.id}>
              <button type="button" onClick={() => onPick(device)} className="player-option">
                <PlayerIcon name="tv" className="size-5 flex-none" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-tx">{device.name}</span>
                  <span className="block truncate text-12 text-tx2">
                    {t(device.protocol === 'chromecast' ? 'cast.kind.chromecast' : 'cast.kind.dlna')}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!cast.active && <p className="player-menu-note player-menu-section pb-1!">{t('cast.note')}</p>}
    </PlayerMenu>
  )
}
