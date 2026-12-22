import { useState } from 'react'
import { useT, type Key } from '@/i18n'
import { Row } from '@/components/Row'
import { ChannelLogo } from '@/components/ChannelLogo'
import { useRecentGuide } from '@/hooks/useRecentGuide'
import { useCompetitionLabel, SPORT_LABEL } from '@/hooks/useCompetitionLabel'
import { isRealChannel, isSportChannel } from '@/lib/channels'
import sportsHeroArt from '@/assets/heroes/sports-hero.webp'
import { clock } from '@/lib/fmt'
import { liveBadge } from '@/lib/matchClock'
import { useNow } from '@/hooks/useNow'
import type { Reminders } from '@/hooks/useReminders'
import { Chip } from '@/components/Chip'
import { ChipScroller } from '@/components/ChipScroller'
import { MatchBoard } from '@/components/sports/MatchBoard'
import { SPORT_ART } from '@/components/sports/sportArt'
import { boardEntries, chipSports, filterEntries, isRecorded, type BoardEntry, type BoardFilter } from '@/lib/sportBoard'
import type { Channel, Match, NowNext, Sport } from '@shared/types'

/** How often the list moves on: tags change at kick-off and rows leave at the final whistle. */
const CLOCK_MS = 30_000
const DAY_MS = 24 * 3600_000

type Day = 'today' | 'tomorrow'

/** The calendar day a time falls on, as a comparable string. */
const dayOf = (time: number): string => new Date(time).toDateString()

/* The order of the sport chips; a sport with nothing to show for the day and chip is left out (chipSports). */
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

const FILTERS: { id: BoardFilter; label: Key }[] = [
  { id: 'all', label: 'sport.filter.all' },
  { id: 'live', label: 'sport.filter.live' },
  { id: 'replays', label: 'sport.filter.replays' }
]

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
 * The Sports page as on the TV (apps/tv-android sport/SportPage.kt): the main live match as the hero over the TV's
 * sports picture, then one bar that stays at the top: "Tümü · Canlı · Tekrar yayınları" and the sports as picture
 * chips in a row that scrolls sideways, Today / Tomorrow at its right with "Jump to now". Under it the sport
 * channels, then every game of the day on the provider's channels as cards (P2 · Saha çizgileri), each game once on
 * all its channels; games the provider does not carry are not shown.
 */
export function SportsPage({ matches: guideMatches, channels, loading, reminders, teamBadges, onPlayMatch, onPlayChannel }: SportsPageProps): React.JSX.Element {
  const t = useT()
  const [tab, setTab] = useState<Day>('today')
  const [picked, setPicked] = useState<Sport | null>(null)
  const [filter, setFilter] = useState<BoardFilter>('all')
  const now = useNow(CLOCK_MS)
  /* The list was read when the page loaded; what has finished since goes. */
  const all = guideMatches.filter((match) => match.stop > now).sort((a, b) => a.start - b.start)
  const isLive = (match: Match): boolean => match.start <= now && match.stop > now && !isRecorded(match)
  const today = dayOf(now)
  const tomorrow = dayOf(now + DAY_MS)
  const format = (n: number): string => n.toLocaleString(t('locale'))

  /* Every game of the chosen day on the provider's channels; the chips count what they would show. */
  const onDay = (entry: BoardEntry): boolean =>
    tab === 'today' ? entry.live || dayOf(entry.start) === today : !entry.live && dayOf(entry.start) === tomorrow
  const dayEntries = boardEntries(all, now).filter(onDay)
  /* A sport with games on the day stays chosen; its chip shows while chosen, the others only with something to show. */
  const sport = picked !== null && dayEntries.some((entry) => entry.sport === picked) ? picked : null
  const sports = chipSports(dayEntries, filter, sport, SPORTS)
  const count = (chip: BoardFilter, of: Sport | null): number => filterEntries(dayEntries, chip, of, () => true).length
  const shown = filterEntries(dayEntries, filter, sport, () => true)

  const inSport = sport ? all.filter((match) => match.sport === sport) : all
  const ofTomorrow = inSport.filter((match) => dayOf(match.start) === tomorrow)
  const heroList = tab === 'today' ? inSport.filter((match) => isLive(match) || dayOf(match.start) === today) : ofTomorrow
  /* The live match the feed vouches for first, then any live one, then the next to come, then the first. */
  const pickHero = (list: Match[]): Match | null =>
    list.find((match) => isLive(match) && match.verified) ??
    list.find(isLive) ??
    list.find((match) => match.start > now && !isRecorded(match)) ??
    list[0] ??
    null
  const hero = pickHero(heroList) ?? pickHero(inSport)

  const sportChannels = channels.filter((channel) => isRealChannel(channel.name) && isSportChannel(channel))
  const channelGuide = useRecentGuide(sportChannels.slice(0, CHANNEL_ROW).map((channel) => channel.id))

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

  const toolbar = (
    <>
      <ChipScroller label={t('sport.filter.label')}>
        {FILTERS.map((item) => {
          const n = count(item.id, sport)
          return (
            <Chip
              key={item.id}
              label={t(item.label)}
              count={format(n)}
              spoken={`${t(item.label)}, ${t('sport.matchCount', { n: format(n) })}`}
              art={item.id === 'all' ? SPORT_ART.all : null}
              mark={item.id === 'live' ? <span aria-hidden="true" className="size-2 flex-none rounded-full bg-live" /> : item.id === 'replays' ? <ReplayMark /> : null}
              /* Tümü is everything: every sport too. */
              pressed={item.id === 'all' ? filter === 'all' && sport === null : filter === item.id}
              onPress={() => {
                setFilter(item.id)
                if (item.id === 'all') setPicked(null)
              }}
            />
          )
        })}
        {sports.length > 0 ? <span aria-hidden="true" className="my-[calc(var(--u)*10)] w-px flex-none self-stretch bg-white/14" /> : null}
        {sports.map((item) => {
          const n = count(filter, item)
          const spoken = [t(SPORT_LABEL[item]), t('sport.matchCount', { n: format(n) })]
          const live = count('live', item)
          if (filter !== 'live' && live > 0) spoken.push(t('sport.liveCount', { n: format(live) }))
          return (
            <Chip
              key={item}
              label={t(SPORT_LABEL[item])}
              count={format(n)}
              spoken={spoken.join(', ')}
              art={SPORT_ART[item] ?? null}
              pressed={sport === item}
              /* A second press on the chosen sport goes back to every sport. */
              onPress={() => setPicked(sport === item ? null : item)}
            />
          )
        })}
      </ChipScroller>
      <div role="tablist" aria-label={t('sport.day.label')} className="flex flex-none gap-[calc(var(--u)*2)] rounded-full bg-white/10 p-[calc(var(--u)*4)]">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === tab}
            onClick={() => setTab(item.id)}
            className={`h-[max(32px,calc(var(--u)*44))] rounded-full px-[calc(var(--u)*20)] text-[max(13.5px,calc(var(--u)*19))] font-semibold whitespace-nowrap transition-colors duration-150 ${
              item.id === tab ? 'bg-white/18 text-tx' : 'text-white/70 hover:text-tx'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </>
  )

  return (
    <>
      <SportHero match={hero} now={now} empty={t(all.length ? 'sport.noneInSport' : 'sport.noneDay')} onPlay={(channelId) => hero && onPlayMatch({ ...hero, channelId })} />

      <main className="shell relative pb-[calc(var(--u)*80)]">
        <MatchBoard
          entries={shown}
          filter={filter}
          now={now}
          canJump={tab === 'today'}
          badges={teamBadges}
          reminders={reminders}
          onPlay={(match, channelId) => onPlayMatch({ ...match, channelId })}
          toolbar={toolbar}
          lead={
            tab === 'today' && sportChannels.length > 0 ? (
              <Section title={t('row.sportChannels')}>
                {sportChannels.slice(0, CHANNEL_ROW).map((channel) => (
                  <SportChannelCard key={channel.id} channel={channel} guide={channelGuide.get(channel.id) ?? null} onPlay={() => onPlayChannel(channel)} />
                ))}
              </Section>
            ) : null
          }
        />
      </main>
    </>
  )
}

/** The replays chip's mark: a turning arrow. */
function ReplayMark(): React.JSX.Element {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none">
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </svg>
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

/** The TV's sport channel card, 260 wide: logo on the same plate as Live TV's cards (legible, not the TV's 76 x 44), its number, what is on, how far it has run. */
function SportChannelCard({ channel, guide, onPlay }: { channel: Channel; guide: NowNext | null; onPlay: () => void }): React.JSX.Element {
  const t = useT()
  const now = guide?.now ?? null
  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={channel.name}
      className="flex h-[max(150px,calc(var(--u)*200))] w-[max(180px,calc(var(--u)*260))] flex-none flex-col rounded-[calc(var(--u)*22)] bg-surf px-[calc(var(--u)*20)] py-[calc(var(--u)*18)] text-left transition-[transform,background-color,box-shadow] duration-150 hover:scale-[1.035] hover:bg-surf2 hover:shadow-[0_0_0_calc(var(--u)*4)_#fff]"
    >
      <span className="flex items-start justify-between">
        <span className="plate h-[max(60px,calc(var(--u)*90))] w-[max(106px,calc(var(--u)*160))] rounded-[calc(var(--u)*12)]">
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
  const competitionOf = useCompetitionLabel()
  const [open, setOpen] = useState<string | null>(null)
  const id = match ? `${match.channelId}|${match.home}|${match.away}|${match.start}` : null
  const live = match ? match.start <= now && match.stop > now && match.tag !== 'replay' && match.tag !== 'highlights' : false
  const isAwaited = live && match?.clock === 'awaited'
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
                  live && !isAwaited ? 'bg-live' : 'bg-white/12'
                }`}
              >
                {live
                  ? [liveBadge(match.clock, t), match.clock === null || isAwaited ? t('match.kickoff', { time: clock(match.start) }) : null].filter(Boolean).join(' · ')
                  : `${day} ${clock(match.start)}`}
              </span>
              <span className="text-[max(13px,calc(var(--u)*18))] font-semibold text-white/70">{competitionOf(match)}</span>
            </span>
            <h1 className="clamped-title line-clamp-2 w-[min(calc(var(--u)*820),100%)] text-[max(30px,calc(var(--u)*52))] leading-[1.1] font-bold tracking-[-0.025em]">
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
