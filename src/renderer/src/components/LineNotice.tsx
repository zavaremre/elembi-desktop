import { useT } from '@/i18n'
import { useNow } from '@/hooks/useNow'
import { countdown } from '@/lib/fmt'
import { NoticeCard } from './NoticeCard'
import type { LineHealth } from '@shared/types'

interface LineNoticeProps {
  health: LineHealth
  /** Opens the setup screen with the server and username kept, for the password alone. */
  onUpdateDetails: () => void
}

/* The time left is shown to the second, so the viewer sees the pause running out rather than a fixed "~15 min". */
const TICK_MS = 1_000

/**
 * Says why the panel is not being asked, on the phones' notice card with the lock: a refused password or a block. Each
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

  const blocked = health.state === 'blocked'
  return (
    /* Bottom centre: shown on every page, it must not sit on a page's own controls or on the toasts. */
    <div role="status" className="fixed bottom-6 left-1/2 z-70 w-[min(520px,calc(100vw-40px))] -translate-x-1/2">
      <NoticeCard
        icon="lock"
        title={
          blocked ? (
            /* Read out by the minute: a status announced every second would talk over everything else. */
            <>
              <span className="tabular-nums" aria-hidden="true">
                {t('line.blockedCountdown', { time: countdown(left) })}
              </span>
              <span className="sr-only">{t('line.blocked', { n: minutes })}</span>
            </>
          ) : (
            t('line.badCredentials')
          )
        }
        message={blocked ? t('line.blockedBody') : t('line.badCredentialsBody')}
        actions={blocked ? [] : [{ label: t('line.update'), onClick: onUpdateDetails }]}
      />
    </div>
  )
}
