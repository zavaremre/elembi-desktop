import { useT } from '@/i18n'
import { useNow } from '@/hooks/useNow'
import { countdown } from '@/lib/fmt'
import { NoticeCard } from './NoticeCard'
import type { LineHealth } from '@shared/types'

interface LineNoticeProps {
  health: LineHealth
  /** The system says there is no network: said instead of anything about the line, which follows from it. */
  offline?: boolean
  /** Opens the setup screen: for the password alone after a refusal, with every field after cut logins (App decides). */
  onUpdateDetails: () => void
  /** Asks the panel again, through the same gate as everything else; offered once the line may be asked. */
  onRetry: () => void
}

/* The time left is shown to the second, so the viewer sees the pause running out rather than a fixed "~15 min". */
const TICK_MS = 1_000

/**
 * Says why the panel is not being asked, on the phones' notice card with the lock: a refused password or a block. Each
 * needs a different thing from the viewer, and "the provider did not answer"
 * sent them to the wrong one.
 */
export function LineNotice({ health, offline = false, onUpdateDetails, onRetry }: LineNoticeProps): React.JSX.Element | null {
  const t = useT()
  const now = useNow(TICK_MS)

  /* One cause, one message: with no network the line's state and the rows' failures are its consequences. Lifts by itself. */
  if (offline) {
    return (
      <div role="status" className="fixed bottom-6 left-1/2 z-70 w-[min(520px,calc(100vw-40px))] -translate-x-1/2">
        <NoticeCard icon="offline" title={t('problem.offline.title')} message={t('problem.offline.notice')} />
      </div>
    )
  }

  /*
   * The login was cut twice in a row: said as what it may be, with the way out first. Shown past the pause too, until
   * the panel answers or new details are saved; "Tekrar dene" waits for the pause, since the gate would send nothing.
   */
  if (health.hint === 'credentials') {
    const left = health.state === 'blocked' || health.state === 'unreachable' ? Math.max(0, health.until - now) : 0
    return (
      <div role="status" className="fixed bottom-6 left-1/2 z-70 w-[min(520px,calc(100vw-40px))] -translate-x-1/2">
        <NoticeCard
          icon="lock"
          title={t('line.hint.title')}
          message={t('line.hint.body')}
          actions={[
            { label: t('line.update'), onClick: onUpdateDetails },
            { label: t('common.retry'), onClick: onRetry, disabled: left > 0 }
          ]}
        >
          {left > 0 ? (
            <p className="mt-1 text-[13px] leading-[18px] font-semibold text-tx">
              {/* Read out by the minute, as the block's countdown is. */}
              <span className="tabular-nums" aria-hidden="true">
                {t('line.hint.wait', { time: countdown(left) })}
              </span>
              <span className="sr-only">{t('line.hint.waitMinutes', { n: Math.max(1, Math.ceil(left / 60_000)) })}</span>
            </p>
          ) : null}
        </NoticeCard>
      </div>
    )
  }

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
