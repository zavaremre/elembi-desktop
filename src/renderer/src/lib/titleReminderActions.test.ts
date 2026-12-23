import { describe, expect, it, vi } from 'vitest'
import { makeT } from '@/i18n'
import type { AnyReminder, Reminder, TitleReminder, VodItem } from '@shared/types'
import { titleReminderActions, type AskedTitle, type TitleReminderActions } from './titleReminderActions'

const AT = new Date(2026, 5, 3, 21).getTime()
const vod = (id: number): VodItem => ({
  id,
  kind: 'vod',
  name: 'Kayıp Orman',
  cover: null,
  rating: null,
  group: 'Filmler',
  country: null,
  audio: null,
  added: 0
})
const kept: TitleReminder = { kind: 'vod', id: 12, title: 'Kayıp Orman', image: null, at: AT }
const programme: Reminder = { channelId: 4, channelName: 'Kanal Dört', title: 'Göl Evi', start: AT, stop: AT + 1, remindAt: AT }

function actions(
  waiting: AnyReminder[],
  asked: AskedTitle | null = null
): TitleReminderActions & { change: ReturnType<typeof vi.fn>; toast: ReturnType<typeof vi.fn>; onAsk: ReturnType<typeof vi.fn> } {
  const change = vi.fn()
  const toast = vi.fn()
  const onAsk = vi.fn()
  /* The provider files this film twice, as 12 and 13. */
  const copies = (item: VodItem): VodItem[] => (item.id === 12 || item.id === 13 ? [item, vod(25 - item.id)] : [item])
  const made: TitleReminderActions = titleReminderActions({ asked, onAsk, reminders: { waiting, change }, groups: { copies }, toast, t: makeT('tr') })
  return { ...made, change, toast, onAsk }
}

describe('the reminder of a film or series', () => {
  it('is the title’s, whichever of its copies it was set on', () => {
    const { of } = actions([programme, kept])
    expect(of(vod(12))).toBe(kept)
    expect(of(vod(13))).toBe(kept)
    expect(of(vod(14))).toBeNull()
  })

  it('asks for the time with the one already set', () => {
    const { ask, onAsk } = actions([kept])
    ask(vod(13), { title: 'Kayıp Orman', image: 'afis.jpg' })
    expect(onAsk).toHaveBeenCalledWith({ target: { kind: 'vod', id: 13, title: 'Kayıp Orman', image: 'afis.jpg' }, kept })
  })

  it('is kept at the time that was picked, in place of the copy’s', () => {
    const target = { kind: 'vod' as const, id: 13, title: 'Kayıp Orman', image: null }
    const { save, change, onAsk, toast } = actions([kept], { target, kept })
    save(AT + 60_000)
    expect(change).toHaveBeenCalledWith({ remove: ['title:vod:12'], add: [{ ...target, at: AT + 60_000 }] })
    expect(onAsk).toHaveBeenCalledWith(null)
    expect(toast.mock.calls[0]?.[0]).toBe('Hatırlatıcı güncellendi')
  })

  it('comes back with "Geri al" after it was taken off, as a programme’s does', () => {
    for (const row of [kept, programme]) {
      const { remove, change, toast } = actions([row])
      remove(row)
      expect(change).toHaveBeenLastCalledWith({ remove: [row === kept ? 'title:vod:12' : `4:${AT}`], add: [] })
      toast.mock.calls[0]?.[1].action.onClick()
      expect(change).toHaveBeenLastCalledWith({ remove: [], add: [row] })
    }
  })
})
