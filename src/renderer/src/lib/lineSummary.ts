import type { Key, Translate } from '@shared/i18n'
import type { LineAccount } from '@shared/lineUsage'

const STATUS_KEYS: Record<string, Key> = {
  expired: 'set.line.status.expired',
  banned: 'set.line.status.banned',
  disabled: 'set.line.status.disabled'
}

/**
 * Settings' "Hat" row from the kept account answer: "2 bağlantı · şu an 1 açık · bitiş 19.12.2027", with the
 * panel's status after it when it is not Active. Null when the panel has not answered or sent no limit.
 */
export function lineSummary(account: LineAccount | null, t: Translate, locale: string): string | null {
  if (!account || account.maxConnections === null || account.maxConnections <= 0) return null
  const parts = [t('set.line.connections', { n: account.maxConnections })]
  if (account.activeCons !== null) parts.push(t('set.line.open', { n: account.activeCons }))
  if (account.expiresAt !== null) parts.push(t('set.line.expires', { date: new Date(account.expiresAt).toLocaleDateString(locale) }))
  const status = account.status
  if (status && status.toLowerCase() !== 'active') {
    const key = STATUS_KEYS[status.toLowerCase()]
    parts.push(key ? t(key) : status)
  }
  return parts.join(' · ')
}
