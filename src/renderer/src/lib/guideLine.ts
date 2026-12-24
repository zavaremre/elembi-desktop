import type { Translate } from '@shared/i18n'
import { canAskGuide, GUIDE_GAP_MS, type GuideStatus } from '@shared/guideStatus'
import { clock, matchDay } from './fmt'

export interface GuideLine {
  /** When the guide came, or that there is none or that it is out of date. */
  value: string
  /** What the row explains: normally where the guide comes from, else why it cannot be refreshed yet. */
  note: string
  isCurrent: boolean
  canRefresh: boolean
}

const whenOf = (at: number, now: number, t: Translate): string => `${matchDay(at, t, now)} ${clock(at)}`

/** Settings' "Yayın akışı" row. A refresh that would send nothing is not offered; the note says from when it is. */
export function guideLine(status: GuideStatus, now: number, t: Translate): GuideLine {
  const { fetchedAt, endsAt, failedAt, askableAt } = status
  if (status.isDownloading) return { value: t('set.guide.refreshing'), note: t('set.guide.note'), isCurrent: false, canRefresh: false }
  const canRefresh = canAskGuide(askableAt, now)
  const isCurrent = fetchedAt !== null && endsAt !== null && endsAt > now
  let value = t('set.guide.none')
  if (isCurrent) value = whenOf(fetchedAt, now, t)
  else if (fetchedAt !== null) value = t('set.guide.stale')

  return { value, note: noteOf(status, now, isCurrent, t), isCurrent, canRefresh }
}

function noteOf(status: GuideStatus, now: number, isCurrent: boolean, t: Translate): string {
  const { fetchedAt, failedAt, askableAt } = status
  if (askableAt === null) return t('set.guide.held')
  if (!canAskGuide(askableAt, now)) {
    const isYoung = (at: number | null): boolean => at !== null && now < at + GUIDE_GAP_MS
    /* The panel's own pause (a block, no answer) when neither the last download nor a failure is what holds it. */
    const reason = isYoung(failedAt) ? 'set.guide.failed' : isYoung(fetchedAt) ? 'set.guide.fresh' : 'set.guide.paused'
    return t(reason, { time: clock(askableAt) })
  }
  return t(fetchedAt !== null && !isCurrent ? 'set.guide.staleNote' : 'set.guide.note')
}
