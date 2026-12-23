import { describe, expect, it } from 'vitest'
import { firstMoment, heldMoment, momentTime, reminderDays, reminderQuarters } from './reminderTimes'

/* Local time throughout, as the viewer picks it. */
const at = (day: number, hour: number, minute = 0): number => new Date(2026, 5, day, hour, minute).getTime()
const day = (date: number): number => at(date, 0)

describe('when a film or series can be reminded of', () => {
  it('starts on this evening at nine, and on tomorrow’s once that has gone by', () => {
    expect(momentTime(firstMoment(at(1, 12), null))).toBe(at(1, 21))
    expect(momentTime(firstMoment(at(1, 21), null))).toBe(at(2, 21))
  })

  it('starts on the time already set, unless it has passed', () => {
    expect(momentTime(firstMoment(at(1, 12), at(3, 18, 45)))).toBe(at(3, 18, 45))
    expect(momentTime(firstMoment(at(1, 12), at(1, 9)))).toBe(at(1, 21))
  })

  it('offers the quarters still to come, today’s from the next one on', () => {
    expect(reminderQuarters(day(1), at(1, 23, 20))).toEqual([23 * 60 + 30, 23 * 60 + 45])
    expect(reminderQuarters(day(2), at(1, 23, 20))).toHaveLength(96)
  })

  it('leaves today out when none of its quarters is left', () => {
    expect(reminderDays(at(1, 12))[0]).toBe(day(1))
    expect(reminderDays(at(1, 23, 50))[0]).toBe(day(2))
  })

  it('never stands on a time that has passed', () => {
    const now = at(1, 21, 5)
    expect(momentTime(heldMoment({ day: day(1), minutes: 9 * 60 }, now))).toBe(at(1, 21, 15))
    expect(momentTime(heldMoment({ day: day(1), minutes: 9 * 60 }, at(2, 0, 1)))).toBe(at(2, 9))
    expect(momentTime(heldMoment({ day: day(5), minutes: 9 * 60 }, now))).toBe(at(5, 9))
  })
})
