import type { Reminder, RemindersChange } from './types'

/*
 * What a reminder is, read by the main process (which keeps them) and the interface (which shows them). The key and
 * the quarter of an hour are elembi-mobile's (catalog/reminderQueries.ts, hooks/useReminders.ts).
 */

/** The viewer is told a quarter of an hour before the start, as on the phones. */
export const REMIND_BEFORE_MS = 15 * 60_000

/** One reminder per channel and start time: a programme moved to another hour is another reminder. */
export const reminderKey = ({ channelId, start }: Pick<Reminder, 'channelId' | 'start'>): string => `${channelId}:${start}`

/** A reminder whose programme is over has nothing left to say. */
export const isReminderPast = (reminder: Reminder, now: number): boolean => reminder.stop <= now

const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/** A row from the file or from the window, checked before it is kept or shown. */
export function isReminder(value: unknown): value is Reminder {
  if (typeof value !== 'object' || value === null) return false
  const row = value as Partial<Record<keyof Reminder, unknown>>
  return (
    Number.isInteger(row.channelId) &&
    typeof row.channelName === 'string' &&
    typeof row.title === 'string' &&
    (row.caption === undefined || typeof row.caption === 'string') &&
    isTime(row.start) &&
    isTime(row.stop) &&
    isTime(row.remindAt)
  )
}

/** The rows after a change: a row added under a key already kept takes its place; the soonest first. */
export function changedReminders(rows: Reminder[], { remove, add }: RemindersChange, now: number): Reminder[] {
  const replaced = new Set([...remove, ...add.map(reminderKey)])
  return [...rows.filter((row) => !replaced.has(reminderKey(row))), ...add]
    .filter((row) => !isReminderPast(row, now))
    .sort((a, b) => a.start - b.start)
}
