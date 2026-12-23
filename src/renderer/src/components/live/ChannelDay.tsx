import { useState } from 'react'
import { useT } from '@/i18n'
import { ReminderBell } from '@/components/ReminderBell'
import type { Reminders } from '@/hooks/useReminders'
import { hasMoreAhead, isEvening, programmesAhead } from '@/lib/channelDay'
import { clock } from '@/lib/fmt'
import { programmeReminder } from '@/lib/reminders'
import type { Channel, EpgEntry } from '@shared/types'

interface ChannelDayProps {
  channel: Channel
  entries: EpgEntry[]
  now: number
  reminders: Reminders
}

/** What the channel shows next, each with its bell; "Tüm akış" opens the rest of today and tomorrow in place. */
export function ChannelDay({ channel, entries, now, reminders }: ChannelDayProps): React.JSX.Element | null {
  const t = useT()
  const [isWhole, setIsWhole] = useState(false)
  const parts = programmesAhead(entries, now, isWhole)
  if (parts.length === 0) return null

  const title = t(isEvening(now) ? 'live.tonight' : 'time.today')
  const isExpandable = hasMoreAhead(entries, now)

  const rows = (programmes: EpgEntry[]): React.JSX.Element => (
    <ul>
      {programmes.map((programme) => (
        <li key={programme.start} className="flex min-h-12 items-center gap-3.5 border-b border-line text-14 last:border-b-0">
          <time dateTime={new Date(programme.start).toISOString()} className="w-14 flex-none font-bold tabular-nums">
            {clock(programme.start)}
          </time>
          <span className="min-w-0 flex-1 truncate font-semibold" title={programme.title}>
            {programme.title}
          </span>
          {/* An adult channel's programme name must not come up later on whatever page is open then. */}
          {channel.adult ? null : (
            <ReminderBell
              title={`${programme.title}, ${clock(programme.start)}`}
              isSet={reminders.has({ channelId: channel.id, start: programme.start })}
              onToggle={() => reminders.toggle(programmeReminder(channel, programme))}
            />
          )}
        </li>
      ))}
    </ul>
  )

  return (
    <section aria-label={title} className="mt-6 border-t border-line pt-4">
      <div className="mb-1.5 flex min-h-8 items-center justify-between gap-4">
        {/* Today may have nothing left while tomorrow does. */}
        <h3 className="text-16 font-semibold">{isWhole && parts[0] && parts[0].at !== now ? t('time.tomorrow') : title}</h3>
        {isExpandable ? (
          <button type="button" aria-expanded={isWhole} onClick={() => setIsWhole(!isWhole)} className="text-14 font-semibold text-tx2 transition-colors hover:text-tx">
            {t(isWhole ? 'live.lessDay' : 'live.fullDay')}
          </button>
        ) : null}
      </div>
      {isWhole
        ? parts.map((part, index) => (
            <div key={part.at}>
              {index > 0 ? <h3 className="mt-5 mb-1.5 text-16 font-semibold">{t('time.tomorrow')}</h3> : null}
              {rows(part.programmes)}
            </div>
          ))
        : rows(parts.flatMap((part) => part.programmes))}
    </section>
  )
}
