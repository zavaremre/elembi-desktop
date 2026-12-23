/*
 * The days and hours a film or series can be reminded of. The phones open the system's own date and time pickers
 * (elembi-mobile AlarmSheet); on a computer it is two short lists, so the hours go by quarters.
 */

/** How far ahead a reminder can be set. */
const DAYS_AHEAD = 30
const STEP_MINUTES = 15
const DAY_MINUTES = 24 * 60
/** The evening hour offered first, as on the phones (notifications/alarmTimes.ts). */
const EVENING_MINUTES = 21 * 60

export interface ReminderMoment {
  /** Midnight of the day, in local time. */
  day: number
  /** Minutes from midnight. */
  minutes: number
}

/** Midnight [days] after the day of [ms]. By the calendar, not by adding hours: a day can have 23 of them. */
function midnight(ms: number, days = 0): number {
  const date = new Date(ms)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime()
}

export function momentTime({ day, minutes }: ReminderMoment): number {
  const date = new Date(day)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, minutes).getTime()
}

function momentOf(ms: number): ReminderMoment {
  const date = new Date(ms)
  return { day: midnight(ms), minutes: date.getHours() * 60 + date.getMinutes() }
}

/** The quarters of a day that are still to come. */
export function reminderQuarters(day: number, now: number): number[] {
  return Array.from({ length: DAY_MINUTES / STEP_MINUTES }, (_, step) => step * STEP_MINUTES).filter((minutes) => momentTime({ day, minutes }) > now)
}

/** The next thirty days; today is not among them once its last quarter has gone by. */
export function reminderDays(now: number): number[] {
  return Array.from({ length: DAYS_AHEAD }, (_, days) => midnight(now, days)).filter((day) => reminderQuarters(day, now).length > 0)
}

/** What the lists start on: the time already set while it is to come, else this evening at nine, else tomorrow's. */
export function firstMoment(now: number, kept: number | null): ReminderMoment {
  if (kept !== null && kept > now) return momentOf(kept)
  const tonight = { day: midnight(now), minutes: EVENING_MINUTES }
  return momentTime(tonight) > now ? tonight : { ...tonight, day: midnight(now, 1) }
}

/**
 * The moment nearest to what was picked that is still to come: going back to today with an hour that has passed, or
 * leaving the lists open over midnight, stands on the first quarter there is.
 */
export function heldMoment(picked: ReminderMoment, now: number): ReminderMoment {
  const days = reminderDays(now)
  const day = days.includes(picked.day) ? picked.day : days[0]
  const quarters = reminderQuarters(day, now)
  return { day, minutes: quarters.includes(picked.minutes) ? picked.minutes : quarters[0] }
}
