import type { Translate } from '@/i18n'

const MINUTE = 60_000

/** How long a programme still runs, in words: "2 sa 8 dk kaldı", "2 sa kaldı", "8 dk kaldı". Never less than a minute. */
export function timeLeft(ms: number, t: Translate): string {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE))
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return t('time.leftM', { m })
  return m === 0 ? t('live.leftH', { h }) : t('live.leftHm', { h, m })
}
