import { useState } from 'react'
import { useT, type Key } from '@/i18n'
import { LiveCategoryItem } from '@/components/LiveCategoryItem'
import { LiveChannelRow } from '@/components/LiveChannelRow'
import { MatchRow } from '@/components/MatchRow'
import { SportIcon, type SportCategory } from '@/components/SportIcon'
import { useNow } from '@/hooks/useNow'
import type { Reminders } from '@/hooks/useReminders'
import type { Channel, Match, Sport } from '@shared/types'

/** How often the list moves on: tags change at kick-off and rows leave at the final whistle. */
const CLOCK_MS = 30_000

/* The order of the column; a sport with nothing on today is left out of it. */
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
  channels: Channel[]
  loading: boolean
  reminders: Reminders
  teamBadges: Map<string, string>
  onPlayMatch: (match: Match) => void
  onPlayChannel: (channel: Channel) => void
}

/** Moves keyboard focus to the previous or next category on the arrow keys. */
function handleArrows(event: React.KeyboardEvent<HTMLElement>): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const rows = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button')]
  const at = rows.indexOf(document.activeElement as HTMLButtonElement)
  if (at === -1) return
  event.preventDefault()
  rows[at + (event.key === 'ArrowDown' ? 1 : -1)]?.focus()
}

/**
 * The sports page laid out like Live TV: the sports down the left, each with
 * its mark and how many fixtures it has today and tomorrow, and the fixtures of
 * the one chosen beside them. The sport channels close the column, for when
 * the guide names nothing worth listing.
 */
export function SportsPage({
  matches: guideMatches,
  channels,
  loading,
  reminders,
  teamBadges,
  onPlayMatch,
  onPlayChannel
}: SportsPageProps): React.JSX.Element {
  const t = useT()
  const [chosen, setChosen] = useState<SportCategory | null>(null)
  const format = (n: number): string => n.toLocaleString(t('locale'))
  const now = useNow(CLOCK_MS)
  /* The list was read when the page loaded; what has finished since goes. */
  const matches = guideMatches.filter((match) => match.stop > now)

  const counts = new Map<Sport, number>()
  for (const match of matches) counts.set(match.sport, (counts.get(match.sport) ?? 0) + 1)
  const categories: { id: SportCategory; count: number }[] = [
    { id: 'all', count: matches.length },
    ...SPORTS.filter((sport) => counts.has(sport)).map((sport) => ({ id: sport, count: counts.get(sport) ?? 0 })),
    { id: 'channels', count: channels.length }
  ]
  /* Without fixtures in the guide the channels are the useful default. A sport
     chosen before a refresh that no longer has any falls back the same way. */
  const fallback: SportCategory = matches.length > 0 ? 'all' : 'channels'
  const current = categories.find((category) => category.id === chosen)?.id ?? fallback
  const listed = current === 'all' ? matches : matches.filter((match) => match.sport === current)

  const label = (text: string): React.JSX.Element => (
    <span className="block h-[34px] truncate text-[10.5px] font-semibold tracking-[0.14em] text-tx3 uppercase">{text}</span>
  )

  if (loading && matches.length === 0 && channels.length === 0) {
    return <p className="shell mono px-[var(--pad)] pt-8 text-[12px] tracking-[0.12em] text-acc uppercase">{t('search.loading')}</p>
  }

  return (
    <main className="shell flex h-[calc(100dvh-66px)] gap-7 px-[var(--pad)] pt-9">
      <nav className="flex w-[clamp(180px,17vw,250px)] flex-none flex-col" aria-label={t('browse.category')}>
        {label(t('browse.category'))}
        <div className="scroll-y -mx-1 flex min-h-0 flex-1 flex-col gap-0.5 px-1 pb-6" onKeyDown={handleArrows}>
          {categories.map((category) => (
            <LiveCategoryItem
              key={category.id}
              label={t(LABEL[category.id])}
              count={format(category.count)}
              icon={<SportIcon category={category.id} />}
              selected={category.id === current}
              onSelect={() => {
                setChosen(category.id)
                document.getElementById('sports-list')?.scrollTo({ top: 0 })
              }}
            />
          ))}
        </div>
      </nav>

      <span className="mb-10 w-px flex-none bg-line" aria-hidden="true" />

      <section className="flex min-w-0 flex-1 flex-col" aria-label={t(LABEL[current])}>
        {label(
          current === 'channels'
            ? `${t(LABEL[current])} · ${t('live.channelCount', { n: format(channels.length) })}`
            : `${t(LABEL[current])} · ${t('sport.matchCount', { n: format(listed.length) })} · ${t('row.meta.todayTomorrow')}`
        )}
        <div id="sports-list" className="scroll-y -mx-1 flex min-h-0 flex-1 flex-col gap-1 px-1 pb-6">
          {current === 'channels' ? (
            channels.length === 0 ? (
              <p className="px-3 pt-2 text-[14px] text-tx3">{t('sport.noChannels')}</p>
            ) : (
              channels.map((channel) => (
                <LiveChannelRow
                  key={channel.id}
                  channel={channel}
                  active={false}
                  onPreview={() => undefined}
                  onPlay={() => onPlayChannel(channel)}
                />
              ))
            )
          ) : listed.length === 0 ? (
            <p className="px-3 pt-2 text-[14px] text-tx3">{t('sport.none')}</p>
          ) : (
            listed.map((match) => (
              <MatchRow
                key={`${match.channelId}-${match.start}`}
                match={match}
                badges={teamBadges}
                now={now}
                reminded={reminders.has(match)}
                onPlay={() => onPlayMatch(match)}
                onRemind={() => reminders.toggle(match)}
              />
            ))
          )}
        </div>
      </section>
    </main>
  )
}
