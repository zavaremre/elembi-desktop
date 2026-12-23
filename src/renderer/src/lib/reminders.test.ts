import { describe, expect, it } from 'vitest'
import type { Reminder } from '@shared/types'
import { changedReminders, isReminder, reminderKey } from '@shared/reminders'
import { dueReminder, remindAtOf } from './reminders'

const MINUTE = 60_000
const NOON = Date.UTC(2026, 5, 1, 12)
const row = (patch: Partial<Reminder> = {}): Reminder => ({
  channelId: 4,
  channelName: 'Kanal Dört',
  title: 'Göl Evi',
  start: NOON,
  stop: NOON + 60 * MINUTE,
  remindAt: NOON - 15 * MINUTE,
  ...patch
})

describe('when a reminder goes off', () => {
  it('is a quarter of an hour before the start', () => {
    expect(remindAtOf(NOON, NOON - 120 * MINUTE)).toBe(NOON - 15 * MINUTE)
  })

  it('is the start itself when the bell was pressed later than that', () => {
    expect(remindAtOf(NOON, NOON - 5 * MINUTE)).toBe(NOON)
    expect(remindAtOf(NOON, NOON - 15 * MINUTE)).toBe(NOON)
  })

  it('shows it from then until its programme is over', () => {
    const rows = [row()]
    expect(dueReminder(rows, NOON - 16 * MINUTE)).toBeNull()
    expect(dueReminder(rows, NOON - 15 * MINUTE)).toBe(rows[0])
    expect(dueReminder(rows, NOON + 59 * MINUTE)).toBe(rows[0])
    expect(dueReminder(rows, NOON + 60 * MINUTE)).toBeNull()
  })

  it('goes on to the next once one was sent away', () => {
    const next = row({ channelId: 5 })
    expect(dueReminder([row({ dismissed: true }), next], NOON)).toBe(next)
  })
})

describe('the kept reminders', () => {
  it('hold one per channel and start, the soonest first', () => {
    const later = row({ start: NOON + 30 * MINUTE })
    const rows = changedReminders([later], { remove: [], add: [row()] }, NOON - 60 * MINUTE)
    expect(rows.map((entry) => entry.start)).toEqual([NOON, NOON + 30 * MINUTE])
    const dismissed = changedReminders(rows, { remove: [], add: [row({ dismissed: true })] }, NOON)
    expect(dismissed).toHaveLength(2)
    expect(dismissed[0].dismissed).toBe(true)
  })

  it('leave with their key, and by themselves once the programme is over', () => {
    expect(changedReminders([row()], { remove: [reminderKey(row())], add: [] }, NOON)).toEqual([])
    expect(changedReminders([row()], { remove: [], add: [] }, NOON + 61 * MINUTE)).toEqual([])
  })

  it('take only rows that are reminders', () => {
    expect(isReminder(row())).toBe(true)
    expect(isReminder(row({ caption: 'Kupa' }))).toBe(true)
    expect(isReminder({ ...row(), start: 'yarın' })).toBe(false)
    expect(isReminder({ channelId: 4 })).toBe(false)
    expect(isReminder(null)).toBe(false)
  })
})
