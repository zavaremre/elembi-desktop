import { useState } from 'react'
import { useT, type Key } from '@/i18n'
import { MatchCard } from '@/components/MatchCard'
import { Row } from '@/components/Row'
import { ChannelLogo } from '@/components/ChannelLogo'
import { useRecentGuide } from '@/hooks/useRecentGuide'
import { isRealChannel, isSportChannel } from '@/lib/channels'
import sportsHeroArt from '@/assets/heroes/sports-hero.webp'
import { clock } from '@/lib/fmt'
import type { SportCategory } from '@/components/SportIcon'
import { SportCard } from '@/components/sports/SportCard'
import { useNow } from '@/hooks/useNow'
import type { Reminders } from '@/hooks/useReminders'
import type { Channel, Match, NowNext, Sport } from '@shared/types'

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
  channels: Channel[]
  loading: boolean
  reminders: Reminders
  teamBadges: Map<string, string>
  onPlayMatch: (match: Match) => void
  onPlayChannel: (channel: Channel) => void
}

/**
 * The Sports page as on the TV (apps/tv-android sport/SportPage.kt): the main live match as the hero over
 * the TV's sports picture, the sports as picture chips with Today / Tomorrow beside them, then rows of the
 * matches on now, those still to come today, the sport channels and tomorrow's (short cards). Tomorrow's
 * tab shows tomorrow's matches as one row of full cards. A match still to come opens its channel; the
 * desktop keeps its reminders on the card.
 */
export function SportsPage({ matches: guideMatches, channels, loading, reminders, teamBadges, onPlayMatch, onPlayChannel }: SportsPageProps): React.JSX.Element {
  const t = useT()
  const [tab, setTab] = useState<Day>('today')
  const [picked, setPicked] = useState<Sport | null>(null)
  const now = useNow(CLOCK_MS)
  /* The list was read when the page loaded; what has finished since goes. */
  const all = guideMatches.filter((match) => match.stop > now).sort((a, b) => a.start - b.start)
  const recorded = (match: Match): boolean => match.tag === 'replay' || match.tag === 'highlights'
  const isLive = (match: Match): boolean => match.start <= now && match.stop > now && !recorded(match)
  const today = dayOf(now)
  const tomorrow = dayOf(now + DAY_MS)

  /* The chips count the whole board, today and tomorrow, as on the TV. */
  const sports = SPORTS.filter((sport) => all.some((match) => match.sport === sport))
  const sport = picked !== null && sports.includes(picked) ? picked : null
  const inSport = sport ? all.filter((match) => match.sport === sport) : all

  const liveNow = inSport.filter(isLive)
  const nextToday = inSport.filter((match) => !isLive(match) && dayOf(match.start) === today)
  const ofTomorrow = inSport.filter((match) => dayOf(match.start) === tomorrow)
  const shown = tab === 'today' ? inSport.filter((match) => isLive(match) || dayOf(match.start) === today) : ofTomorrow
  /* The live match the feed vouches for first, then any live one, then the next to come, then the first. */
  const pickHero = (list: Match[]): Match | null =>
    list.find((match) => isLive(match) && match.verified) ??
    list.find(isLive) ??
    list.find((match) => match.start > now && !recorded(match)) ??
    list[0] ??
    null
  const hero = pickHero(shown) ?? pickHero(inSport)

  const sportChannels = channels.filter((channel) => isRealChannel(channel.name) && isSportChannel(channel))
  const channelGuide = useRecentGuide(sportChannels.slice(0, CHANNEL_ROW).map((channel) => channel.id))

  const card = (match: Match, short = false): React.JSX.Element => (
    <MatchCard
      key={`${match.channelId}-${match.start}-${match.home}`}
      match={match}
      badges={teamBadges}
      now={now}
      short={short}
      reminded={reminders.has(match)}
      onRemind={() => reminders.toggle(match)}
      onPlay={() => onPlayMatch(match)}
    />
  )
  const tabs: { id: Day; label: string }[] = [
    { id: 'today', label: t('time.today') },
    { id: 'tomorrow', label: t('time.tomorrow') }
  ]

  if (loading && guideMatches.length === 0) {
    return (
      <main aria-busy="true" className="shell px-[var(--pad)] pt-8">
        <p className="text-[14px] font-medium text-tx3">{t('search.loading')}</p>
      </main>
    )
  }

  return (
    <>
      <SportHero match={hero} now={now} empty={t(all.length ? 'sport.noneInSport' : 'sport.noneDay')} onPlay={(channelId) => hero && onPlayMatch({ ...hero, channelId })} />

      <main className="shell relative pb-[calc(var(--u)*80)]">
        <div className="flex items-center gap-[calc(var(--u)*10)] px-[var(--pad)]">
          <div role="tablist" aria-label={t('sport.kinds')} className="flex min-w-0 flex-1 gap-[calc(var(--u)*10)] overflow-hidden">
            <SportCard sport="all" label={t('live.all')} matches={all.length} live={all.filter(isLive).length} selected={sport === null} onSelect={() => setPicked(null)} />
            {sports.map((item) => {
              const of = all.filter((match) => match.sport === item)
              return (
                <SportCard key={item} sport={item} label={t(LABEL[item])} matches={of.length} live={of.filter(isLive).length} selected={sport === item} onSelect={() => setPicked(item)} />
              )
            })}
          </div>
          <div role="tablist" aria-label={t('nav.sports')} className="flex flex-none gap-[calc(var(--u)*2)] rounded-full bg-white/10 p-[calc(var(--u)*4)]">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={item.id === tab}
                onClick={() => setTab(item.id)}
                className={`h-[max(32px,calc(var(--u)*44))] rounded-full px-[calc(var(--u)*20)] text-[max(13.5px,calc(var(--u)*19))] font-semibold transition-colors duration-150 hover:bg-white hover:text-ink ${
                  item.id === tab ? 'bg-white/18 text-tx' : 'text-white/70'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'today' ? (
          <>
            {liveNow.length > 0 ? <Section title={t('sport.row.live')}>{liveNow.map((match) => card(match))}</Section> : null}
            {nextToday.length > 0 ? <Section title={t('sport.row.next')}>{nextToday.map((match) => card(match))}</Section> : null}
            {sportChannels.length > 0 ? (
              <Section title={t('row.sportChannels')}>
                {sportChannels.slice(0, CHANNEL_ROW).map((channel) => (
                  <SportChannelCard key={channel.id} channel={channel} guide={channelGuide.get(channel.id) ?? null} onPlay={() => onPlayChannel(channel)} />
                ))}
              </Section>
            ) : null}
            {ofTomorrow.length > 0 ? <Section title={t('time.tomorrow')}>{ofTomorrow.map((match) => card(match, true))}</Section> : null}
          </>
        ) : ofTomorrow.length > 0 ? (
          <Section title={t('time.tomorrow')}>{ofTomorrow.map((match) => card(match))}</Section>
        ) : null}
      </main>
    </>
  )
}

/** Sport channels shown in their row; the rest are on Live TV. */
const CHANNEL_ROW = 30

/** A row of the page, 28 under the one above (SportPage.kt sectionParams). */
function Section({ title, children }: { title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="pt-[calc(var(--u)*28)] [&>section]:pb-0">
      <Row title={title}>{children}</Row>
    </div>
  )
}

/** The TV's 260 x 168 sport channel card: logo on its plate and number, what is on, how far it has run. */
function SportChannelCard({ channel, guide, onPlay }: { channel: Channel; guide: NowNext | null; onPlay: () => void }): React.JSX.Element {
  const t = useT()
  const now = guide?.now ?? null
  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={channel.name}
      className="flex h-[max(120px,calc(var(--u)*168))] w-[max(180px,calc(var(--u)*260))] flex-none flex-col rounded-[calc(var(--u)*22)] bg-surf px-[calc(var(--u)*20)] py-[calc(var(--u)*18)] text-left transition-[transform,background-color,box-shadow] duration-150 hover:scale-[1.035] hover:bg-surf2 hover:shadow-[0_0_0_calc(var(--u)*4)_#fff]"
    >
      <span className="flex items-start justify-between">
        <span className="plate h-[max(32px,calc(var(--u)*44))] w-[max(56px,calc(var(--u)*76))] rounded-[calc(var(--u)*10)] p-[calc(var(--u)*4)]">
          <ChannelLogo name={channel.name} logo={channel.logo} size={12} />
        </span>
        <span className="text-[max(11.5px,calc(var(--u)*15))] font-semibold text-white/55 tabular-nums">{channel.num}</span>
      </span>
      <span className="flex-1" />
      <span className={`truncate text-[max(13px,calc(var(--u)*18))] font-semibold ${now ? 'text-tx' : 'text-white/55'}`}>{now?.title ?? t('card.noGuide')}</span>
      <span className={`mt-[calc(var(--u)*8)] flex h-[max(3px,calc(var(--u)*4))] overflow-hidden rounded-full bg-white/14 ${now ? '' : 'invisible'}`}>
        <span className="rounded-full bg-live" style={{ width: `${Math.round((guide?.progress ?? 0) * 100)}%` }} />
      </span>
    </button>
  )
}

/* The TV's scrims over the sports picture (SportPage.kt heroView). */
const SCRIMS = [
  'linear-gradient(to right, rgb(8 9 11) 0%, rgb(8 9 11) 18%, rgb(8 9 11 / .55) 30%, rgb(8 9 11 / 0) 46%)',
  'linear-gradient(to top, rgb(8 9 11) 0%, rgb(8 9 11 / .7) 22%, rgb(8 9 11 / 0) 50%)'
].join(', ')

/**
 * The TV's sports hero: its picture from 300 px in, the copy 150 under the header: the kick-off chip (red
 * with the minute while live), the league, the teams in 52 px with the score, which channel it is on, the
 * guide's description, Watch or Open channel, and "Other channels" laying the match's other channels out.
 */
function SportHero({ match, now, empty, onPlay }: { match: Match | null; now: number; empty: string; onPlay: (channelId: number) => void }): React.JSX.Element {
  const t = useT()
  const [open, setOpen] = useState<string | null>(null)
  const id = match ? `${match.channelId}|${match.home}|${match.away}|${match.start}` : null
  const live = match ? match.start <= now && match.stop > now && match.tag !== 'replay' && match.tag !== 'highlights' : false
  const minute =
    match?.clock === 'halftime' ? t('match.halfTime') : match?.clock ? `${match.clock.minute}${match.clock.added ? '+' : ''}'` : null
  const others = match?.alternatives ?? []
  const day = match && dayOf(match.start) === dayOf(now) ? t('time.today') : t('time.tomorrow')

  return (
    <section aria-label={match ? `${match.home} – ${match.away}` : t('nav.sports')} className="relative -mt-[var(--header)] h-[calc(var(--u)*704)] min-h-[470px] shrink-0">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[calc(var(--u)*728)] min-h-[490px] overflow-hidden">
        <img src={sportsHeroArt} alt="" draggable={false} className="absolute top-0 right-0 left-[calc(var(--u)*300)] h-full w-[calc(100%-var(--u)*300)] object-cover" />
        <div className="absolute inset-0" style={{ backgroundImage: SCRIMS }} />
      </div>
      <div className="relative flex flex-col items-start gap-[calc(var(--u)*18)] px-[var(--pad)] pt-[calc(var(--header)+var(--u)*150)]">
        {match ? (
          <>
            <span className="flex items-center gap-[calc(var(--u)*12)]">
              <span
                className={`rounded-full px-[calc(var(--u)*12)] py-[calc(var(--u)*5)] text-[max(12px,calc(var(--u)*16))] font-bold tracking-[0.04em] tabular-nums ${
                  live ? 'bg-live' : 'bg-white/12'
                }`}
              >
                {live ? [t('match.live'), minute].filter(Boolean).join(' · ') : `${day} ${clock(match.start)}`}
              </span>
              <span className="text-[max(13px,calc(var(--u)*18))] font-semibold text-white/70">{match.league}</span>
            </span>
            <h1 className="line-clamp-2 w-[min(calc(var(--u)*820),100%)] text-[max(30px,calc(var(--u)*52))] leading-[1.1] font-bold tracking-[-0.025em]">
              {match.home}
              {match.score ? (
                <span className="text-white/70 tabular-nums">
                  {'  '}
                  {match.score.home} – {match.score.away}
                  {'  '}
                </span>
              ) : (
                ' – '
              )}
              {match.away}
            </h1>
            <p className="w-[min(calc(var(--u)*820),100%)] text-[max(14px,calc(var(--u)*22))] leading-[1.3] font-medium text-white/70">
              {[
                t(live ? 'sport.hero.liveOn' : 'sport.hero.on', { channel: match.channelName }),
                others.length ? t('sport.hero.alternatives', { n: others.length }) : null
              ]
                .filter(Boolean)
                .join(' ')}
            </p>
            {match.description && match.description !== match.league ? (
              <p className="line-clamp-3 w-[min(calc(var(--u)*640),100%)] text-[max(14px,calc(var(--u)*20))] leading-[1.5] font-medium text-white/70">
                {match.description}
              </p>
            ) : null}
            <div className="mt-[calc(var(--u)*2)] flex flex-wrap gap-[calc(var(--u)*10)]">
              <button type="button" onClick={() => onPlay(match.channelId)} className="btn-primary">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7 4.5v15l12-7.5z" />
                </svg>
                {live ? t('match.watch') : t('match.openChannel')}
              </button>
              {others.length > 0 ? (
                <button type="button" onClick={() => setOpen(open === id ? null : id)} aria-expanded={open === id} className="btn-glass is-plain">
                  {t('sport.otherChannels')}
                </button>
              ) : null}
              {open === id
                ? others.map((other) => (
                    <button key={other.channelId} type="button" onClick={() => onPlay(other.channelId)} className="btn-glass is-plain">
                      {other.channelName}
                    </button>
                  ))
                : null}
            </div>
          </>
        ) : (
          <>
            <h1 className="text-[max(30px,calc(var(--u)*52))] leading-[1.1] font-bold tracking-[-0.025em]">{t('nav.sports')}</h1>
            <p className="w-[min(calc(var(--u)*820),100%)] text-[max(14px,calc(var(--u)*22))] leading-[1.3] font-medium text-white/70">{empty}</p>
          </>
        )}
      </div>
    </section>
  )
}
