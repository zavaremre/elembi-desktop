import type { GuideStatus } from '@shared/guideStatus'
import type { Translate } from '@shared/i18n'
import { clock, matchDay } from './fmt'
import { turkishLocative } from './turkishLocative'

interface ListsState {
  /** When the channel and film lists were read from the panel; null while that is not known. */
  listedAt: number | null
  /** Null until the main process has said how the guide stands. */
  guide: GuideStatus | null
  isRefreshing: boolean
}

/** A time as it is said: "14:00" is "on dört", so its ending follows the hour. */
function spokenTime(time: string): string {
  const [hour, minute] = time.split(':')
  return minute === '00' ? String(Number(hour)) : time
}

/**
 * What stands under "Kanallar ve yayın akışı": when the lists were last read, or what is wrong with the guide. A
 * subscription without a guide has nothing out of date, so that case only gives the time.
 */
export function listsLine({ listedAt, guide, isRefreshing }: ListsState, now: number, t: Translate): string | null {
  if (isRefreshing || guide?.isDownloading) return t('set.guide.refreshing')
  if (guide && guide.fetchedAt !== null && (guide.endsAt === null || guide.endsAt <= now)) return t('set.lists.guideStale')
  if (listedAt === null) return null
  const time = clock(listedAt)
  return t('set.lists.at', { day: matchDay(listedAt, t, now), time, ending: turkishLocative(spokenTime(time)) })
}
