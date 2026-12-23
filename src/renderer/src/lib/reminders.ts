import { REMIND_BEFORE_MS, isReminderPast } from '@shared/reminders'
import type { Channel, EpgEntry, Match, Reminder } from '@shared/types'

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

/** The reminder to show now: its time has come, its programme is not over and the viewer has not sent it away. */
export function dueReminder(reminders: Reminder[], now: number): Reminder | null {
  return reminders.find((row) => !row.dismissed && row.remindAt <= now && !isReminderPast(row, now)) ?? null
}
