import type { Key, Translate } from '@shared/i18n'
import { lineStatusKind, type LineAccount, type LineStatus } from '@shared/lineUsage'

const STATUS_KEYS: Record<Exclude<LineStatus, 'active' | 'other'>, Key> = {
  expired: 'line.status.expired',
  banned: 'line.status.banned',
  disabled: 'line.status.disabled',
  trial: 'line.status.trial'
}

/**
 * Settings' "Hat" row from the kept account answer: "2 bağlantı · şu an 1 açık · bitiş 19.12.2027", with the
 * panel's status after it when it is not Active. Null when the panel has not answered or sent no limit.
 */
export function lineSummary(account: LineAccount | null, t: Translate, locale: string): string | null {
  if (!account || account.maxConnections === null || account.maxConnections <= 0) return null
  const parts = [t('line.usage.connections', { n: account.maxConnections })]
  if (account.activeCons !== null) parts.push(t('line.usage.open', { n: account.activeCons }))
  if (account.expiresAt !== null) parts.push(t('line.usage.expires', { date: new Date(account.expiresAt).toLocaleDateString(locale) }))
  const status = lineStatusKind(account.status)
  if (status === 'other' && account.status) parts.push(account.status)
  else if (status !== 'active' && status !== 'other') parts.push(t(STATUS_KEYS[status]))
  return parts.join(' · ')
}
