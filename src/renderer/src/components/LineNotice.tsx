import { useT } from '@/i18n'
import { useNow } from '@/hooks/useNow'
import { countdown } from '@/lib/fmt'
import type { LineHealth } from '@shared/types'

interface LineNoticeProps {
  health: LineHealth
  /** Opens the setup screen with the server and username kept, for the password alone. */
  onUpdateDetails: () => void
}

/* The time left is shown to the second, so the viewer sees the pause running out rather than a fixed "~15 min". */
const TICK_MS = 1_000

/**
 * Says why the panel is not being asked: a refused password or a block. Each
 * needs a different thing from the viewer, and "the provider did not answer"
 * sent them to the wrong one.
 */
export function LineNotice({ health, onUpdateDetails }: LineNoticeProps): React.JSX.Element | null {
  const t = useT()
  const now = useNow(TICK_MS)

  if (health.state === 'ok' || health.state === 'unreachable') return null
  if (health.state === 'blocked' && now >= health.until) return null

  const left = health.state === 'blocked' ? health.until - now : 0
  const minutes = Math.max(1, Math.ceil(left / 60_000))

  return (
    <div
      role="status"
      /* Bottom centre: shown on every page, it must not sit on a page's own controls in the top corner. */
      className="fixed bottom-6 left-1/2 z-70 flex w-[min(560px,calc(100vw-40px))] -translate-x-1/2 items-start gap-3 rounded-[14px] border border-live/45 bg-ink2/95 px-4 py-3 shadow-[0_22px_50px_-18px_rgba(0,0,0,.9)] backdrop-blur-[20px]"
    >
      <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-live" aria-hidden="true" />
      <div className="min-w-0">
        <div className="text-[13px] font-bold">
          {health.state === 'badCredentials' ? (
            t('line.badCredentials')
          ) : (
            <>
              {/* Read out by the minute: a status announced every second would talk over everything else. */}
              <span className="tabular-nums" aria-hidden="true">
                {t('line.blockedCountdown', { time: countdown(left) })}
              </span>
              <span className="sr-only">{t('line.blocked', { n: minutes })}</span>
            </>
          )}
        </div>
        <p className="mt-0.5 text-[12px] leading-snug text-tx2">
          {health.state === 'badCredentials' ? t('line.badCredentialsBody') : t('line.blockedBody')}
        </p>
      </div>
      {health.state === 'badCredentials' ? (
        <button
          type="button"
          onClick={onUpdateDetails}
          className="ml-1 h-8 shrink-0 self-center rounded-[9px] bg-tx px-3 text-[12.5px] font-bold text-ink"
        >
          {t('line.update')}
        </button>
      ) : null}
    </div>
  )
}
