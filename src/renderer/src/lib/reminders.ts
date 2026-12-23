import { REMIND_BEFORE_MS, isReminderPast, isTitleReminder } from '@shared/reminders'
import type { Translate } from '@/i18n'
import { clock, matchDay } from './fmt'
import type { AnyReminder, Channel, EpgEntry, Match, Reminder } from '@shared/types'

/** What a bell is about: a match or a programme, before it is known when the reminder goes off. */
export type ReminderTarget = Omit<Reminder, 'remindAt' | 'dismissed'>

/** A match as its reminder names it, with its competition over the teams. */
export function matchReminder(match: Match, competition: string): ReminderTarget {
  return {
    channelId: match.channelId,
    channelName: match.channelName,
    title: `${match.home} – ${match.away}`,
    caption: competition,
    start: match.start,
    stop: match.stop
  }
}

export function programmeReminder(channel: Pick<Channel, 'id' | 'name'>, programme: EpgEntry): ReminderTarget {
  return { channelId: channel.id, channelName: channel.name, title: programme.title, start: programme.start, stop: programme.stop }
}

/**
 * A quarter of an hour before the start. A bell pressed later than that rings at the start instead: going off the
 * moment it is pressed would tell the viewer what they are looking at, and nothing afterwards.
 */
export function remindAtOf(start: number, now: number): number {
  return start - now > REMIND_BEFORE_MS ? start - REMIND_BEFORE_MS : start
}

/** The day and hour of a reminder, as its bell, its question and the list of them say it: "Yarın, 21:00". */
export const reminderWhen = (at: number, t: Translate): string => `${matchDay(at, t)}, ${clock(at)}`

/** Its time has come: a quarter of an hour before a programme, or the time picked for a title. */
const isTimeUp = (row: AnyReminder, now: number): boolean => (isTitleReminder(row) ? row.at : row.remindAt) <= now

/** Still ahead of the viewer: neither over nor already seen. A title's reminder leaves the store once it was seen. */
export const isWaiting = (row: AnyReminder, now: number): boolean => !isReminderPast(row, now) && (isTitleReminder(row) || !row.dismissed)

/** The reminder to show now: its time has come, its programme is not over and the viewer has not sent it away. */
export function dueReminder(reminders: readonly AnyReminder[], now: number): AnyReminder | null {
  return reminders.find((row) => isWaiting(row, now) && isTimeUp(row, now)) ?? null
}
