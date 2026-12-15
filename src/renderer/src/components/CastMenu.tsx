import { useEffect } from 'react'
import { useT } from '@/i18n'
import type { Cast } from '@/hooks/useCast'
import type { CastDevice } from '@shared/types'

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
    <div className="absolute right-0 bottom-12 z-10 w-[272px] overflow-hidden rounded-[14px] border border-white/14 bg-ink2/95 shadow-[0_26px_60px_-20px_rgba(0,0,0,.9)] backdrop-blur-[20px]">
      <div className="mono border-b border-line px-3 pt-2.5 pb-2 text-[9.5px] tracking-[0.14em] text-tx3 uppercase">{t('cast.button')}</div>

      {cast.active ? (
        <button type="button" onClick={onStop} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[12.5px] text-tx hover:bg-white/8">
          {t('cast.stop')}
        </button>
      ) : devices === null ? (
        <p role="status" className="px-3 py-3 text-[12.5px] text-tx2">
          {t('cast.searching')}
        </p>
      ) : cast.denied ? (
        <div className="px-3 py-3">
          <p className="text-[12.5px] text-tx2">{t('cast.denied')}</p>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => void window.elembi.cast.openNetworkSettings().catch(() => undefined)}
              className="rounded-[9px] bg-tx px-3 py-1.5 text-[12px] font-bold text-ink hover:opacity-90"
            >
              {t('cast.openSettings')}
            </button>
            <button type="button" onClick={search} className="rounded-[9px] border border-line bg-white/10 px-3 py-1.5 text-[12px] font-bold hover:bg-white/16">
              {t('cast.retry')}
            </button>
          </div>
        </div>
      ) : devices.length === 0 ? (
        <div className="px-3 py-3">
          <p className="text-[12.5px] text-tx2">{t('cast.none')}</p>
          <button type="button" onClick={search} className="mt-2.5 rounded-[9px] border border-line bg-white/10 px-3 py-1.5 text-[12px] font-bold hover:bg-white/16">
            {t('cast.retry')}
          </button>
        </div>
      ) : (
        <ul className="py-1">
          {devices.map((device) => (
            <li key={device.id}>
              <button
                type="button"
                onClick={() => onPick(device)}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-white/8 focus-visible:bg-white/8"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0 text-tx2" aria-hidden="true">
                  <rect x="2" y="4" width="20" height="13" rx="2" />
                  <path d="M8 21h8" />
                </svg>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-bold text-tx">{device.name}</span>
                  <span className="mono block truncate text-[10.5px] text-tx3">{t(device.protocol === 'chromecast' ? 'cast.kind.chromecast' : 'cast.kind.dlna')}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!cast.active ? <p className="border-t border-line px-3 py-2 text-[10.5px] leading-snug text-tx3">{t('cast.note')}</p> : null}
    </div>
  )
}
