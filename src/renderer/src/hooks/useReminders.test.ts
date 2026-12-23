// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { changedReminders } from '@shared/reminders'
import type { AnyReminder, RemindersChange } from '@shared/types'
import type { ReminderTarget } from '@/lib/reminders'
import { useReminders } from './useReminders'

const MINUTE = 60_000
const NOON = Date.UTC(2026, 5, 1, 12)
const target: ReminderTarget = { channelId: 4, channelName: 'Kanal Dört', title: 'Göl Evi', start: NOON, stop: NOON + 60 * MINUTE }

/** The main process's side: what it keeps, and hands back. */
let kept: AnyReminder[] = []

describe('the bells', () => {
  beforeEach(() => {
    kept = []
    vi.useFakeTimers()
    vi.setSystemTime(NOON - 60 * MINUTE)
    vi.stubGlobal('elembi', {
      store: {
        reminders: async () => kept,
        changeReminders: async (change: RemindersChange) => (kept = changedReminders(kept, change, Date.now()))
      }
    })
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('go off a quarter of an hour before, once, and stay set when sent away', async () => {
    const { result } = renderHook(() => useReminders(0))
    await act(async () => undefined)
    await act(async () => expect(result.current.toggle(target)).toBe(true))
    expect(result.current.has(target)).toBe(true)
    expect(result.current.due).toBeNull()

    await act(() => vi.advanceTimersByTimeAsync(46 * MINUTE))
    expect(result.current.due?.title).toBe('Göl Evi')

    await act(async () => result.current.dismiss())
    expect(result.current.due).toBeNull()
    expect(result.current.has(target)).toBe(true)
  })

  it('come back after a restart, without the ones already sent away', async () => {
    kept = [{ ...target, remindAt: NOON - 15 * MINUTE, dismissed: true }]
    vi.setSystemTime(NOON)
    const { result } = renderHook(() => useReminders(0))
    await act(async () => undefined)
    expect(result.current.has(target)).toBe(true)
    expect(result.current.due).toBeNull()
  })

  it('are taken off by a second press', async () => {
    const { result } = renderHook(() => useReminders(0))
    await act(async () => undefined)
    await act(async () => void result.current.toggle(target))
    await act(async () => expect(result.current.toggle(target)).toBe(false))
    expect(result.current.has(target)).toBe(false)
    expect(kept).toEqual([])
  })
  it('hold a film until it was seen, however late, and let it go then', async () => {
    const film: AnyReminder = { kind: 'vod', id: 12, title: 'Kayıp Orman', image: null, at: NOON }
    kept = [film]
    vi.setSystemTime(NOON - 60 * MINUTE)
    const { result } = renderHook(() => useReminders(0))
    await act(async () => undefined)
    expect(result.current.waiting).toEqual([film])
    expect(result.current.due).toBeNull()

    await act(() => vi.advanceTimersByTimeAsync(240 * MINUTE))
    expect(result.current.due).toEqual(film)

    await act(async () => result.current.dismiss())
    expect(result.current.waiting).toEqual([])
    expect(kept).toEqual([])
  })
})
