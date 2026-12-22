import type { Translate } from '@/i18n'
import type { MatchClock } from '@shared/types'

/** The football minute a clock shows ("67", "90+"), or null when it tells none. */
export function minuteOf(clock: MatchClock): string | null {
  if (clock === null || typeof clock === 'string') return null
  return `${clock.minute}${clock.added ? '+' : ''}`
}

/**
 * The badge of a match on now: "CANLI · 67'", "CANLI · İY", or only "CANLI" when the feed does not tell where the
 * game is. A game the feed still had not begun after its hour is not called live: "BAŞLAMASI BEKLENİYOR".
 */
export function liveBadge(clock: MatchClock, t: Translate): string {
  if (clock === 'awaited') return t('match.awaited')
  if (clock === 'halftime') return `${t('match.live')} · ${t('match.halfTime')}`
  const minute = minuteOf(clock)
  return minute ? `${t('match.live')} · ${minute}'` : t('match.live')
}
