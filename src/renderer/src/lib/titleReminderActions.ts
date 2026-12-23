import { isTitleReminder, reminderKey } from '@shared/reminders'
import type { ShowToast } from '@/components/toast/ToastContext'
import type { StoredReminders } from '@/hooks/useReminders'
import type { TitleReminders } from '@/hooks/useTitleReminders'
import type { Translate } from '@/i18n'
import type { AnyReminder, TitleReminder } from '@shared/types'
import { reminderWhen } from './reminders'
import type { TitleGroups } from './titleGroups'

/** The title whose hour is being asked for, with the reminder it already has. */
export interface AskedTitle {
  target: Omit<TitleReminder, 'at'>
  kept: TitleReminder | null
}

interface TitleReminderOptions {
  asked: AskedTitle | null
  onAsk: (asked: AskedTitle | null) => void
  reminders: Pick<StoredReminders, 'waiting' | 'change'>
  groups: Pick<TitleGroups, 'copies'>
  toast: ShowToast
  t: Translate
}

export interface TitleReminderActions extends TitleReminders {
  /** The answer to the question: the hour the asked title is to be reminded at. */
  save: (at: number) => void
  /** Takes a reminder off, whatever it is of, and offers to put it back. */
  remove: (row: AnyReminder) => void
}

/** Setting, changing and taking off reminders: what the bells, their question and the list of them share. */
export function titleReminderActions({ asked, onAsk, reminders, groups, toast, t }: TitleReminderOptions): TitleReminderActions {
  const { waiting, change } = reminders

  /* The provider files a film several times; the reminder is the title's, not the copy's it was set on. */
  const of: TitleReminders['of'] = (item) => {
    const titles = waiting.filter(isTitleReminder)
    if (titles.length === 0) return null
    const keys = new Set(groups.copies(item).map(reminderKey))
    return titles.find((row) => keys.has(reminderKey(row))) ?? null
  }

  return {
    of,
    ask: (item, shown) => onAsk({ target: { kind: item.kind, id: item.id, ...shown }, kept: of(item) }),
    save: (at) => {
      if (!asked) return
      const { target, kept } = asked
      onAsk(null)
      change({ remove: kept ? [reminderKey(kept)] : [], add: [{ ...target, at }] })
      toast(t(kept ? 'reminder.title.updated' : 'reminder.on'), {
        icon: 'reminder',
        caption: target.title,
        picture: target.image,
        detail: t('reminder.title.setFor', { when: reminderWhen(at, t) })
      })
    },
    remove: (row) => {
      onAsk(null)
      change({ remove: [reminderKey(row)], add: [] })
      toast(t('reminder.off'), {
        icon: 'reminder',
        caption: row.title,
        picture: isTitleReminder(row) ? row.image : null,
        action: { label: t('common.undo'), onClick: () => change({ remove: [], add: [row] }) }
      })
    }
  }
}
