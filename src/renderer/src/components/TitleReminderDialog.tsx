import { useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useModalFocus } from '@/hooks/useModalFocus'
import { useNow } from '@/hooks/useNow'
import { useT } from '@/i18n'
import { clock, matchDay } from '@/lib/fmt'
import { firstMoment, heldMoment, momentTime, reminderDays, reminderQuarters } from '@/lib/reminderTimes'
import { PickerMenu } from './title/PickerMenu'

interface TitleReminderDialogProps {
  title: string
  /** The hour it is set for now, when it is. */
  keptAt: number | null
  onSave: (at: number) => void
  onRemove: () => void
  onCancel: () => void
}

/** How often the lists drop the quarters that have gone by. */
const CLOCK_MS = 30_000

/** "Ne zaman hatırlatalım?": the day and the hour of a film's or series' reminder. Esc leaves it as it was. */
export function TitleReminderDialog({ title, keptAt, onSave, onRemove, onCancel }: TitleReminderDialogProps): React.JSX.Element {
  const t = useT()
  const id = useId()
  const dialog = useRef<HTMLDivElement>(null)
  const save = useRef<HTMLButtonElement>(null)
  const now = useNow(CLOCK_MS)
  const [picked, setPicked] = useState(() => firstMoment(now, keptAt))
  useModalFocus(dialog, save, onCancel)

  const moment = heldMoment(picked, now)
  const hourOf = (minutes: number): string => clock(momentTime({ day: moment.day, minutes }))
  const day = matchDay(moment.day, t)
  const hour = hourOf(moment.minutes)

  return createPortal(
    <div className="win-clip modal-scrim fixed inset-0 z-100 grid place-items-center p-6">
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-heading`}
        aria-describedby={`${id}-title ${id}-note`}
        className="w-full max-w-[460px] rounded-[20px] border border-white/12 bg-surf p-7 shadow-[0_40px_90px_-30px_rgba(0,0,0,.95)]"
      >
        <h2 id={`${id}-heading`} className="text-18 font-semibold text-tx">
          {t('reminder.title.heading')}
        </h2>
        <p id={`${id}-title`} className="mt-1 line-clamp-2 text-16 text-tx2">
          {title}
        </p>
        <div className="reminder-pickers">
          <div className="reminder-picker">
            <PickerMenu
              name={`${t('reminder.title.day')}: ${day}`}
              listName={t('reminder.title.day')}
              options={reminderDays(now).map((ms) => ({ id: ms, label: matchDay(ms, t) }))}
              picked={moment.day}
              onPick={(ms) => setPicked({ ...moment, day: ms })}
            >
              <span className="truncate">{day}</span>
            </PickerMenu>
          </div>
          <div className="reminder-picker">
            <PickerMenu
              name={`${t('reminder.title.hour')}: ${hour}`}
              listName={t('reminder.title.hour')}
              options={reminderQuarters(moment.day, now).map((minutes) => ({ id: minutes, label: hourOf(minutes) }))}
              picked={moment.minutes}
              onPick={(minutes) => setPicked({ ...moment, minutes })}
            >
              <span className="tabular-nums">{hour}</span>
            </PickerMenu>
          </div>
        </div>
        <p id={`${id}-note`} className="mt-4 text-14 leading-relaxed text-pretty text-tx2">
          {t('reminder.title.note')}
        </p>
        <div className="mt-7 flex flex-wrap justify-end gap-3">
          {keptAt === null ? null : (
            <button type="button" className="btn-glass mr-auto" onClick={onRemove}>
              {t('reminder.title.remove')}
            </button>
          )}
          <button type="button" className="btn-glass" onClick={onCancel}>
            {t('common.cancel')}
          </button>
          <button ref={save} type="button" className="btn-primary" onClick={() => onSave(momentTime(moment))}>
            {t(keptAt === null ? 'reminder.title.save' : 'reminder.title.update')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
