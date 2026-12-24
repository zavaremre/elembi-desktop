import { useGuideStatus } from '@/hooks/useGuideStatus'
import { useNow } from '@/hooks/useNow'
import { useT } from '@/i18n'
import { connectionLead } from '@/lib/connectionLead'
import { listsLine } from '@/lib/listsLine'
import { canAskGuide } from '@shared/guideStatus'
import type { LineHealth, ProviderStatus } from '@shared/types'
import { ConnectionTick } from './ConnectionTick'
import { SettingsCard } from './SettingsCard'
import { SettingsRow } from './SettingsRow'

export interface ConnectionCardProps {
  /** The login answer the pages already have: Settings asks the panel nothing of its own. */
  status: ProviderStatus | null
  isConnecting: boolean
  line: LineHealth
  isOnline: boolean
  /** The channel, film or series lists are being read. */
  isRefreshing: boolean
  /** Reads the lists again from the panel. */
  onRefresh: () => void
  /** Logs in again after a failure, then takes up the lists. */
  onRetry: () => void
  /** The setup screen for details the panel refused. */
  onUpdateDetails: () => void
  /** The setup screen for a changed or another subscription. */
  onEditProvider: () => void
  /** A newer programme guide came: what the pages read from the old one is read again. */
  onNewGuide: () => void
}

/** How often the clock is looked at: a pause that ends, a guide that may be asked for again. */
const CLOCK_MS = 30_000

/** The first card: whether the subscription works, how old its lists are, and the way to change it. */
export function ConnectionCard({
  status,
  isConnecting,
  line,
  isOnline,
  isRefreshing,
  onRefresh,
  onRetry,
  onUpdateDetails,
  onEditProvider,
  onNewGuide
}: ConnectionCardProps): React.JSX.Element {
  const t = useT()
  const now = useNow(CLOCK_MS)
  const guide = useGuideStatus(onNewGuide)
  const lead = connectionLead({ status, isLoading: isConnecting, line, isOnline }, now, t)
  const isBusy = isRefreshing || guide.status?.isDownloading === true

  const handleRefresh = (): void => {
    onRefresh()
    /* The guide keeps its own pause between two downloads; inside it only the lists are read. */
    if (guide.status && canAskGuide(guide.status.askableAt, now)) guide.refresh()
  }

  return (
    <SettingsCard>
      <SettingsRow label={lead?.title ?? t('set.connecting')} note={lead?.note} lead={lead ? <ConnectionTick isOk={lead.isOk} /> : null}>
        {lead?.action === 'retry' ? (
          <button type="button" className="settings-button" disabled={isBusy} onClick={onRetry}>
            {t('common.retry')}
          </button>
        ) : null}
        {lead?.action === 'update' ? (
          <button type="button" className="settings-button" onClick={onUpdateDetails}>
            {t('line.update')}
          </button>
        ) : null}
      </SettingsRow>
      <SettingsRow
        label={t('set.lists.label')}
        note={listsLine({ listedAt: status?.listedAt ?? null, guide: guide.status, isRefreshing }, now, t)}
        isLive
      >
        <button type="button" className="settings-button" disabled={isBusy} onClick={handleRefresh}>
          {t('set.adv.refresh')}
        </button>
      </SettingsRow>
      <SettingsRow label={t('set.nav.provider')}>
        <button type="button" className="settings-button" onClick={onEditProvider}>
          {t('set.provider.change')}
        </button>
      </SettingsRow>
    </SettingsCard>
  )
}
