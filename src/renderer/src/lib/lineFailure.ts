import type { Key, Vars } from '@shared/i18n'
import type { LineHealth } from '@shared/types'

/**
 * Why a stream would not open, as far as the line can tell: a refused password
 * or a block gets its own words; otherwise the stream itself is the likely
 * cause and `fallback` stands.
 */
export function lineFailure(health: LineHealth | null, t: (key: Key, vars?: Vars) => string, fallback: string, now = Date.now()): string {
  if (!health) return fallback
  if (health.state === 'badCredentials') return `${t('line.badCredentials')}. ${t('line.badCredentialsBody')}`
  if (health.state === 'ok' || now >= health.until) return fallback
  const n = Math.max(1, Math.ceil((health.until - now) / 60_000))
  return health.state === 'blocked' ? `${t('line.blocked', { n })}. ${t('line.blockedBody')}` : t('line.unreachable', { n })
}
