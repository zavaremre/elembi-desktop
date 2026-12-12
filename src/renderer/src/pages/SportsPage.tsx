import { useState } from 'react'
import { useT, type Key } from '@/i18n'
import { MatchRow } from '@/components/MatchRow'
import type { SportCategory } from '@/components/SportIcon'
import { SportCard } from '@/components/sports/SportCard'
import { useNow } from '@/hooks/useNow'
import type { Reminders } from '@/hooks/useReminders'
import type { Match, Sport } from '@shared/types'

/** How often the list moves on: tags change at kick-off and rows leave at the final whistle. */
const CLOCK_MS = 30_000
const DAY_MS = 24 * 3600_000

type Day = 'today' | 'tomorrow'

/** The calendar day a time falls on, as a comparable string. */
const dayOf = (time: number): string => new Date(time).toDateString()

/* The order of the cards; a sport with nothing on that day is left out. */
const SPORTS: Sport[] = [
  'football',
  'basketball',
  'volleyball',
  'tennis',
  'handball',
  'motorsport',
  'americanFootball',
  'hockey',
  'baseball',
  'combat',
  'other'
]

const LABEL: Record<SportCategory, Key> = {
  all: 'sport.all',
  football: 'sport.football',
  basketball: 'sport.basketball',
  volleyball: 'sport.volleyball',
  tennis: 'sport.tennis',
  handball: 'sport.handball',
  motorsport: 'sport.motorsport',
  americanFootball: 'sport.americanFootball',
  hockey: 'sport.hockey',
  baseball: 'sport.baseball',
  combat: 'sport.combat',
  other: 'sport.other',
  channels: 'row.sportChannels'
}

interface SportsPageProps {
  matches: Match[]
  loading: boolean
  reminders: Reminders
  teamBadges: Map<string, string>
  onPlayMatch: (match: Match) => void
}

/**
 * The Sports page, after the phone's: today's or tomorrow's matches in kick-off
 * order, narrowed to one sport by the picture cards when the day has more than
 * one. The sport channels are on Live TV.
 */
export function SportsPage({ matches: guideMatches, loading, reminders, teamBadges, onPlayMatch }: SportsPageProps): React.JSX.Element {
  const t = useT()
  const [tab, setTab] = useState<Day>('today')
  const [picked, setPicked] = useState<Sport | null>(null)
  const format = (n: number): string => n.toLocaleString(t('locale'))
  const now = useNow(CLOCK_MS)
  /* The list was read when the page loaded; what has finished since goes. */
  const all = guideMatches.filter((match) => match.stop > now).sort((a, b) => a.start - b.start)
  const isLive = (match: Match): boolean => match.live && match.start <= now
  const wanted = dayOf(tab === 'tomorrow' ? now + DAY_MS : now)
  const ofDay = all.filter((match) => dayOf(match.start) === wanted || (tab === 'today' && isLive(match)))

  /* The day's sports in the page's order; a choice the day no longer has falls back on all. */
  const sports = SPORTS.filter((sport) => ofDay.some((match) => match.sport === sport))
  const sport = picked !== null && sports.includes(picked) ? picked : null
  const listed = sport ? ofDay.filter((match) => match.sport === sport) : ofDay

  const count = (list: Match[]): { matches: number; live: number } => ({
    matches: list.length,
    live: list.filter(isLive).length
  })
  const tabs: { id: Day; label: string }[] = [
    { id: 'today', label: t('time.today') },
    { id: 'tomorrow', label: t('time.tomorrow') }
  ]

  if (loading && guideMatches.length === 0) {
    return <p className="shell mono px-[var(--pad)] pt-8 text-[12px] tracking-[0.12em] text-acc uppercase">{t('search.loading')}</p>
  }

  return (
    <main className="shell flex h-[calc(100dvh-66px)] gap-7 px-[var(--pad)] pt-6">
      <div id="sports-list" className="scroll-y flex min-w-0 flex-1 flex-col gap-7 pb-10">
        <div role="tablist" aria-label={t('nav.sports')} className="flex flex-none gap-2">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === tab}
              onClick={() => setTab(item.id)}
              className={`h-9 rounded-full px-4 text-[13.5px] font-bold transition-colors ${
                item.id === tab ? 'bg-tx text-ink' : 'border border-line bg-white/6 text-tx2 hover:bg-white/10 hover:text-tx'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {sports.length > 1 ? (
          <div
            role="tablist"
            aria-label={t('sport.kinds')}
            className="flex flex-none gap-3 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,#000_92%,transparent)]"
          >
            <SportCard sport="all" label={t('sport.all')} {...count(ofDay)} selected={sport === null} onSelect={() => setPicked(null)} />
            {sports.map((item) => (
              <SportCard
                key={item}
                sport={item}
                label={t(LABEL[item])}
                {...count(ofDay.filter((match) => match.sport === item))}
                selected={sport === item}
                onSelect={() => setPicked(item)}
              />
            ))}
          </div>
        ) : null}

        <section className="flex flex-col gap-1" aria-label={t(tab === 'today' ? 'sport.todayMatches' : 'sport.tomorrowMatches')}>
          <h2 className="mb-2 text-[20px] font-bold tracking-[-0.01em]">
            {t(tab === 'today' ? 'sport.todayMatches' : 'sport.tomorrowMatches')}{' '}
            <span className="font-normal text-tx3">· {format(listed.length)}</span>
          </h2>
          {listed.length === 0 ? (
            <p className="px-3 pt-2 text-[14px] text-tx2">{t('sport.noneDay')}</p>
          ) : (
            listed.map((match) => (
              <MatchRow
                key={`${match.channelId}-${match.start}-${match.home}`}
                match={match}
                badges={teamBadges}
                now={now}
                reminded={reminders.has(match)}
                onPlay={() => onPlayMatch(match)}
                onRemind={() => reminders.toggle(match)}
              />
            ))
          )}
        </section>
      </div>
    </main>
  )
}
