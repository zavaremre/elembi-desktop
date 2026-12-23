import { useCallback, useEffect, useState } from 'react'
import { changedReminders, isReminderPast, reminderKey } from '@shared/reminders'
import { dueReminder, remindAtOf, type ReminderTarget } from '@/lib/reminders'
import type { Reminder, RemindersChange } from '@shared/types'
import { useNow } from './useNow'

const TICK_MS = 30_000

export interface Reminders {
  has: (target: Pick<Reminder, 'channelId' | 'start'>) => boolean
  toggle: (target: ReminderTarget) => void
}

interface StoredReminders extends Omit<Reminders, 'toggle'> {
  /** Says whether the bell is now set. */
  toggle: (target: ReminderTarget) => boolean
  /** The one whose time has come, until it is dismissed or its programme is over. */
  due: Reminder | null
  dismiss: () => void
}

/**
 * The viewer's reminders of matches and programmes, kept in the main process so they survive a restart, and the one
 * to show now. They go off only while the app is open: the desktop has no system notifications and asks for none.
 *
 * [revision] changes when another subscription was saved; its reminders are its own.
 */
export function useReminders(revision: number): StoredReminders {
  const [rows, setRows] = useState<Reminder[]>([])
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
    due,
    dismiss: () => {
      if (due) change({ remove: [], add: [{ ...due, dismissed: true }] })
    }
  }
}
