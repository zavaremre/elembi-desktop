import { useCallback, useEffect, useState } from 'react'
import { changedReminders, isReminderPast, isTitleReminder, reminderKey } from '@shared/reminders'
import { dueReminder, isWaiting, remindAtOf, type ReminderTarget } from '@/lib/reminders'
import type { AnyReminder, Reminder, RemindersChange } from '@shared/types'
import { useNow } from './useNow'

const TICK_MS = 30_000

/** The bells of matches and programmes; a film's or a series' is useTitleReminders. */
export interface Reminders {
  has: (target: Pick<Reminder, 'channelId' | 'start'>) => boolean
  toggle: (target: ReminderTarget) => void
}

export interface StoredReminders extends Omit<Reminders, 'toggle'> {
  /** Says whether the bell is now set. */
  toggle: (target: ReminderTarget) => boolean
  /** Every reminder the viewer has yet to see, films and series among them, the soonest first. */
  waiting: AnyReminder[]
  change: (next: RemindersChange) => void
  /** The one whose time has come, until it is dismissed or its programme is over. */
  due: AnyReminder | null
  dismiss: () => void
}

/**
 * The viewer's reminders, kept in the main process so they survive a restart, and the one to show now. They go off
 * only while the app is open: the desktop has no system notifications and asks for none.
 *
 * [revision] changes when another subscription was saved; its reminders are its own.
 */
export function useReminders(revision: number): StoredReminders {
  const [rows, setRows] = useState<AnyReminder[]>([])
  const now = useNow(TICK_MS)

  useEffect(() => {
    let isAlive = true
    window.elembi.store
      .reminders()
      .then((kept) => isAlive && setRows(kept))
      .catch((error: unknown) => console.warn('[reminders] not read:', error))
    return () => {
      isAlive = false
    }
  }, [revision])

  /* The bell answers the click at once; the kept list replaces the guess when it lands, as for favourites. */
  const change = useCallback((next: RemindersChange): void => {
    setRows((current) => changedReminders(current, next, Date.now()))
    window.elembi.store
      .changeReminders(next)
      .then(setRows)
      .catch((error: unknown) => console.warn('[reminders] not kept:', error))
  }, [])

  const has: Reminders['has'] = (target) => {
    const key = reminderKey(target)
    return rows.some((row) => reminderKey(row) === key && !isReminderPast(row, now))
  }
  const due = dueReminder(rows, now)

  return {
    has,
    toggle: (target) => {
      const isSet = !has(target)
      change(isSet ? { remove: [], add: [{ ...target, remindAt: remindAtOf(target.start, Date.now()) }] } : { remove: [reminderKey(target)], add: [] })
      return isSet
    },
    waiting: rows.filter((row) => isWaiting(row, now)),
    change,
    due,
    dismiss: () => {
      if (!due) return
      /* A programme's bell stays set until it is over; a title's has nothing to wait for once it was seen. */
      change(isTitleReminder(due) ? { remove: [reminderKey(due)], add: [] } : { remove: [], add: [{ ...due, dismissed: true }] })
    }
  }
}
