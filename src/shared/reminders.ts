import type { AnyReminder, Reminder, RemindersChange, TitleReminder } from './types'

/*
 * What a reminder is, read by the main process (which keeps them) and the interface (which shows them). The key and
 * the quarter of an hour are elembi-mobile's (catalog/reminderQueries.ts, hooks/useReminders.ts), as is a title's key
 * (catalog/alarmQueries.ts).
 */

/** The viewer is told a quarter of an hour before the start, as on the phones. */
export const REMIND_BEFORE_MS = 15 * 60_000

/**
 * One reminder per channel and start time: a programme moved to another hour is another reminder. A film or series
 * has one, whatever its time: another time takes the place of the first.
 */
export const reminderKey = (row: Pick<Reminder, 'channelId' | 'start'> | Pick<TitleReminder, 'kind' | 'id'>): string =>
  'kind' in row ? `title:${row.kind}:${row.id}` : `${row.channelId}:${row.start}`

const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/** A match's or a programme's row from the file or from the window, checked before it is kept or shown. */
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

/** A film's or series' row, checked the same way. */
export function isTitleReminder(value: unknown): value is TitleReminder {
  if (typeof value !== 'object' || value === null) return false
  const row = value as Partial<Record<keyof TitleReminder, unknown>>
  return (
    (row.kind === 'vod' || row.kind === 'series') &&
    Number.isInteger(row.id) &&
    typeof row.title === 'string' &&
    (row.image === null || typeof row.image === 'string') &&
    isTime(row.at)
  )
}

export const isAnyReminder = (value: unknown): value is AnyReminder => isReminder(value) || isTitleReminder(value)

/** The hour a reminder is about: the programme's start, or the time picked for a title. */
export const reminderTime = (row: AnyReminder): number => (isTitleReminder(row) ? row.at : row.start)

/**
 * A reminder whose programme is over has nothing left to say. A title's stays until the viewer has seen it: they go
 * off only while the app is open, and one picked for an evening the app was closed is still worth telling.
 */
export const isReminderPast = (row: AnyReminder, now: number): boolean => !isTitleReminder(row) && row.stop <= now

/** The rows after a change: a row added under a key already kept takes its place; the soonest first. */
export function changedReminders(rows: readonly AnyReminder[], { remove, add }: RemindersChange, now: number): AnyReminder[] {
  const replaced = new Set([...remove, ...add.map(reminderKey)])
  return remindersToCome([...rows.filter((row) => !replaced.has(reminderKey(row))), ...add], now)
}

/** The rows that still have something to say, the soonest first. */
export const remindersToCome = (rows: readonly AnyReminder[], now: number): AnyReminder[] =>
  rows.filter((row) => !isReminderPast(row, now)).sort((a, b) => reminderTime(a) - reminderTime(b))
