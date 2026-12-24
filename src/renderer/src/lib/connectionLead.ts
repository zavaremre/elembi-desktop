import type { Translate } from '@shared/i18n'
import { lineStatusKind } from '@shared/lineUsage'
import type { LineHealth, ProviderStatus } from '@shared/types'

export interface ConnectionLead {
  isOk: boolean
  title: string
  note: string | null
  /** The way out this case has: asking again, or entering the details again. */
  action: 'retry' | 'update' | null
}

interface ConnectionState {
  /** The last login answer; null before the first one. */
  status: ProviderStatus | null
  isLoading: boolean
  line: LineHealth
  isOnline: boolean
}

const MINUTE_MS = 60_000

const minutesLeft = (until: number, now: number): number => Math.max(1, Math.ceil((until - now) / MINUTE_MS))

const bad = (title: string, note: string | null = null, action: ConnectionLead['action'] = null): ConnectionLead => ({
  isOk: false,
  title,
  note,
  action
})

/** The first line of Settings: whether the subscription works, until when, and else why not. Null while connecting. */
export function connectionLead({ status, isLoading, line, isOnline }: ConnectionState, now: number, t: Translate): ConnectionLead | null {
  /* One cause, one message: without a network everything below is its consequence. */
  if (!isOnline) return bad(t('problem.offline.title'))
  const isPaused = (line.state === 'blocked' || line.state === 'unreachable') && now < line.until
  if (line.hint) return bad(t('line.hint.title'), isPaused ? t('line.hint.waitMinutes', { n: minutesLeft(line.until, now) }) : null, 'update')
  if (line.state === 'badCredentials') return bad(t('line.badCredentials'), null, 'update')
  if (line.state === 'blocked' || line.state === 'unreachable') {
    /* Nothing would be sent during the pause, so asking again is offered once it is over. */
    if (!isPaused) return bad(t('set.provider.badTitle'), null, 'retry')
    const wait = t(line.state === 'blocked' ? 'line.blocked' : 'line.hint.waitMinutes', { n: minutesLeft(line.until, now) })
    return bad(t('set.provider.badTitle'), wait)
  }
  if (!status) return isLoading ? null : bad(t('set.provider.badTitle'), null, 'retry')
  if (!status.ok) return bad(t('set.provider.badTitle'), status.message ?? null, 'retry')
  return accountLead(status, now, t)
}

/** A login the panel accepted, which a panel also gives for a subscription that has ended or was closed. */
function accountLead({ user }: ProviderStatus, now: number, t: Translate): ConnectionLead {
  const kind = lineStatusKind(user?.status)
  const until = user?.expires
  if (kind === 'banned' || kind === 'disabled') return bad(t(`line.status.${kind}`))
  if (kind === 'expired' || (user?.expiresAt != null && user.expiresAt <= now)) {
    return bad(t('line.status.expired'), until ? t('set.provider.endedOn', { date: until }) : null)
  }
  return {
    isOk: true,
    title: t('set.provider.okTitle'),
    note: until ? t('set.provider.okUntil', { date: until }) : t('set.provider.okNoEnd'),
    action: null
  }
}
