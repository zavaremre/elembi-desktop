import type { EpgEntry } from '@shared/types'

/** Programmes shown before the whole day is asked for. */
export const NEXT_UP = 5
const EVENING_FROM = 18
const NIGHT_UNTIL = 5

/** Midnight at the start of the day [days] after the one [now] falls on, in local time. */
function dayStart(now: number, days: number): number {
  const date = new Date(now)
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return date.getTime()
}

/** Whether what comes next is tonight's rather than today's. */
export function isEvening(now: number): boolean {
  const hour = new Date(now).getHours()
  return hour >= EVENING_FROM || hour < NIGHT_UNTIL
}

export interface DayPart {
  /** Any time on the day, for its name. */
  at: number
  programmes: EpgEntry[]
}

/**
 * What a channel shows after the programme on now, a part for each calendar day: the next few, or everything through
 * tomorrow. A part with nothing left is not made.
 */
export function programmesAhead(entries: readonly EpgEntry[], now: number, isWhole: boolean): DayPart[] {
  const tomorrow = dayStart(now, 1)
  const end = dayStart(now, 2)
  const ahead = entries.filter((entry) => entry.start > now && entry.start < end)
  const shown = isWhole ? ahead : ahead.slice(0, NEXT_UP)
  const parts: DayPart[] = [
    { at: now, programmes: shown.filter((entry) => entry.start < tomorrow) },
    { at: tomorrow, programmes: shown.filter((entry) => entry.start >= tomorrow) }
  ]
  return parts.filter((part) => part.programmes.length > 0)
}

/** Whether there is more ahead than the next few. */
export function hasMoreAhead(entries: readonly EpgEntry[], now: number): boolean {
  const end = dayStart(now, 2)
  return entries.filter((entry) => entry.start > now && entry.start < end).length > NEXT_UP
}
