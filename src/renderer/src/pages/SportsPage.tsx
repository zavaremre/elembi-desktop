import { useState } from 'react'
import { useT, type Key } from '@/i18n'
import { MatchCard } from '@/components/MatchCard'
import { Row } from '@/components/Row'
import { SPORT_ART } from '@/components/sports/sportArt'
import { clock } from '@/lib/fmt'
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
 * The Sports page as on the TV (board "02 · Spor", TvSportScreen): the featured match as the hero, the
 * sport chips and the today/tomorrow switch, the matches on now as a row of match cards, then the ones
 * still to come and the replays. One sport can be picked when the day has more than one. The sport
 * channels are on Live TV.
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

  /* The hero: the match on now the feed vouches for first, else the next to start. */
  const live = listed.filter(isLive)
  const liveSorted = [...live].sort((a, b) => Number(Boolean(b.verified)) - Number(Boolean(a.verified)))
  const recorded = (match: Match): boolean => match.tag === 'replay' || match.tag === 'highlights'
  const upcoming = listed.filter((match) => !isLive(match) && !recorded(match))
  const replays = listed.filter((match) => !isLive(match) && recorded(match))
  const featured = liveSorted[0] ?? upcoming[0] ?? null
  const card = (match: Match, layout: 'rail' | 'grid'): React.JSX.Element => (
    <div key={`${match.channelId}-${match.start}-${match.home}`} className={layout === 'grid' ? '[&>div]:w-full' : undefined}>
      <MatchCard
        match={match}
        badges={teamBadges}
        now={now}
        reminded={reminders.has(match)}
        onRemind={() => reminders.toggle(match)}
        onPlay={() => onPlayMatch(match)}
      />
    </div>
  )
  const grid = (title: string, list: Match[]): React.JSX.Element | null =>
    list.length === 0 ? null : (
      <section className="mb-10 px-[var(--pad)]" aria-label={title}>
        <h2 className="section-title mb-3.5">
          {title} <span className="text-[13px] font-medium tracking-normal text-tx3">{format(list.length)}</span>
        </h2>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(256px,1fr))] gap-4 min-[1800px]:grid-cols-[repeat(auto-fill,minmax(340px,1fr))]">
          {list.map((match) => card(match, 'grid'))}
        </div>
      </section>
    )

  if (loading && guideMatches.length === 0) {
    return (
      <main aria-busy="true" className="shell px-[var(--pad)] pt-8">
        <p className="text-[14px] font-medium text-tx3">{t('search.loading')}</p>
      </main>
    )
  }

  return (
    <>
      {featured ? (
        <SportHero
          match={featured}
          now={now}
          onPlay={(channelId) => onPlayMatch({ ...featured, channelId })}
        />
      ) : (
        <div className="h-6" />
      )}

      <main className="shell relative pb-24">
        <div className="flex flex-wrap items-center gap-2.5 px-[var(--pad)] pb-9">
          {sports.length > 1 ? (
            <div role="tablist" aria-label={t('sport.kinds')} className="flex min-w-0 flex-1 flex-wrap gap-2.5">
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
          ) : (
            <span className="flex-1" />
          )}
          <div role="tablist" aria-label={t('nav.sports')} className="ml-auto flex flex-none gap-0.5 rounded-full bg-white/8 p-1">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={item.id === tab}
                onClick={() => setTab(item.id)}
                className={`h-8 rounded-full px-4 text-[14px] transition-colors ${
                  item.id === tab ? 'bg-white/18 font-semibold text-tx' : 'font-medium text-white/70 hover:text-tx'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {listed.length === 0 ? (
          <p className="px-[var(--pad)] text-[14.5px] font-medium text-tx3">{t('sport.noneDay')}</p>
        ) : (
          <>
            {live.length > 0 ? (
              <Row title={t('sport.liveNow')} meta={format(live.length)} skeleton="still">
                {liveSorted.map((match) => card(match, 'rail'))}
              </Row>
            ) : null}
            {grid(t(tab === 'today' ? 'sport.upNextToday' : 'sport.tomorrowMatches'), upcoming)}
            {grid(t('sport.replays'), replays)}
          </>
        )}
      </main>
    </>
  )
}

/** The featured match as the TV's sports hero: live badge and minute, the score, the channel, İzle. */
function SportHero({ match, now, onPlay }: { match: Match; now: number; onPlay: (channelId: number) => void }): React.JSX.Element {
  const t = useT()
  const onAir = match.start <= now && match.stop > now
  const minute =
    match.clock === 'halftime' ? t('match.halftime') : match.clock ? `${match.clock.minute}${match.clock.added ? '+' : ''}'` : null
  const art = SPORT_ART[match.sport]
  const others = match.alternatives ?? []

  return (
    <section aria-label={`${match.home} – ${match.away}`} className="relative -mt-[66px] shrink-0 overflow-hidden">
      {art ? (
        <img src={art} alt="" aria-hidden="true" className="absolute inset-y-0 right-0 h-full w-[72%] object-cover opacity-70" />
      ) : null}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-ink)_22%,rgba(8,9,11,.55)_42%,rgba(8,9,11,0)_64%),linear-gradient(0deg,var(--color-ink)_0%,rgba(8,9,11,.7)_22%,rgba(8,9,11,0)_55%),linear-gradient(180deg,rgba(8,9,11,.6)_0%,rgba(8,9,11,0)_22%)]"
      />
      <div className="shell relative flex min-h-[clamp(360px,48vh,500px)] flex-col justify-end gap-4 px-[var(--pad)] pt-[108px] pb-[clamp(28px,4vh,48px)]">
        <span className="flex items-center gap-3 text-[14px] font-semibold text-white/80">
          {onAir ? (
            <span className="live-badge">
              <i className="h-1.5 w-1.5 rounded-full bg-white" />
              {minute ? `${t('badge.live')} · ${minute}` : t('badge.live')}
            </span>
          ) : (
            <span className="rounded-full bg-white/14 px-2.5 py-[3px] text-[12px] font-bold tabular-nums">{clock(match.start)}</span>
          )}
          {match.league}
        </span>
        <h1 className="max-w-[820px] text-[clamp(32px,2.7vw,50px)] leading-[1.08] font-bold tracking-[-0.025em]">
          {match.home}{' '}
          {match.score ? (
            <span className="font-medium text-white/75 tabular-nums">
              {match.score.home} – {match.score.away}
            </span>
          ) : (
            <span className="font-medium text-white/50">–</span>
          )}{' '}
          {match.away}
        </h1>
        <p className="max-w-[640px] text-[clamp(14.5px,0.9vw,17px)] leading-[1.5] font-medium text-white/72">
          {others.length > 0
            ? t('sport.heroOn', { channel: match.channelName, n: others.length })
            : t('sport.heroOnOne', { channel: match.channelName })}
        </p>
        <div className="mt-1 flex flex-wrap gap-3">
          <button type="button" onClick={() => onPlay(match.channelId)} className="btn-primary pr-6 pl-5">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M7 4.5v15l12-7.5z" />
            </svg>
            {onAir ? t('match.watch') : t('match.openChannel')}
          </button>
          {others.slice(0, 3).map((other) => (
            <button key={other.channelId} type="button" onClick={() => onPlay(other.channelId)} className="btn-glass">
              {other.channelName}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
