import { useMemo, useRef, useState } from 'react'
import { useLocale, useT } from '@/i18n'
import { Chip } from '@/components/Chip'
import { ChipScroller } from '@/components/ChipScroller'
import { NoticeCard } from '@/components/NoticeCard'
import { Row } from '@/components/Row'
import { Segmented } from '@/components/Segmented'
import { ChannelPlate } from '@/components/sports/ChannelPlate'
import { ChannelsMenu } from '@/components/sports/ChannelsMenu'
import { FeatureMatch } from '@/components/sports/FeatureMatch'
import { MatchLine, type MatchCards } from '@/components/sports/MatchLine'
import { MatchList } from '@/components/sports/MatchList'
import { NextMatches } from '@/components/sports/NextMatches'
import { SPORT_ART } from '@/components/sports/sportArt'
import { SportCredits } from '@/components/sports/SportCredits'
import { SportSection } from '@/components/sports/SportSection'
import { SportSkeleton } from '@/components/sports/SportSkeleton'
import { SPORT_LABEL } from '@/hooks/useCompetitionLabel'
import { useNow } from '@/hooks/useNow'
import type { Reminders } from '@/hooks/useReminders'
import { useSportBoard } from '@/hooks/useSportBoard'
import { useViewportWidth } from '@/hooks/useViewportWidth'
import { sportChannelRow } from '@/lib/liveGroups'
import { boardColumns, inBoardOrder, type BoardEntry } from '@/lib/sportBoard'
import { isAllEvening, type SportView } from '@/lib/sportPage'
import type { Channel, FeedCredit, Match, Sport } from '@shared/types'

/** How often the page moves on: a game goes live at kick-off and leaves at the final whistle. */
const CLOCK_MS = 30_000
/** Lines of live games before "See all": more would push the evening out of sight. */
const LIVE_LINES = 2
/** Sport channels in their row; the rest are on Live TV. */
const CHANNEL_ROW = 30

interface SportsPageProps {
  matches: Match[]
  channels: Channel[]
  loading: boolean
  /** The games could not be read; onRetry asks for them again. */
  hasFailed: boolean
  reminders: Reminders
  teamBadges: Map<string, string>
  /** The sources the listings ask to be named with. */
  credits: FeedCredit[]
  onPlayMatch: (match: Match) => void
  onPlayChannel: (channel: Channel) => void
  /** Opens Live TV on its sport channels. */
  onSeeChannels: () => void
  onRetry: () => void
}

/**
 * Sport: the game to watch now with the next ones beside it, then the day's games of the chosen sport (on now, still
 * to come, shown again) and the sport channels. Everything comes from the guide the app already has and the feed the
 * main process reads: opening the page or going through it asks the panel for nothing.
 */
export function SportsPage(props: SportsPageProps): React.JSX.Element {
  const { matches, channels, loading, hasFailed, reminders, teamBadges, credits, onPlayMatch, onPlayChannel, onSeeChannels, onRetry } = props
  const t = useT()
  const locale = useLocale()
  const now = useNow(CLOCK_MS)
  const columns = boardColumns(useViewportWidth())
  const board = useSportBoard(matches, now)
  /* Thousands of channels: gone through when the list changes, not on every tick of the clock. */
  const sportChannels = useMemo(() => sportChannelRow(channels).slice(0, CHANNEL_ROW), [channels])
  const [menu, setMenu] = useState<{ match: Match; anchor: HTMLElement } | null>(null)
  const barTop = useRef<HTMLDivElement>(null)
  const upcomingHeading = useRef<HTMLHeadingElement>(null)

  if (loading && matches.length === 0) return <SportSkeleton columns={columns} />

  const collator = new Intl.Collator(locale)
  const count = (n: number): string => n.toLocaleString(t('locale'))
  const gamesText = (n: number): string => t('sport.matchCount', { n: count(n) })
  const firstOf = (entries: BoardEntry[], n: number): BoardEntry[] => inBoardOrder(entries, now, collator, columns).slice(0, n)
  const handlePlay = (match: Match, channelId: number): void => onPlayMatch({ ...match, channelId })
  const cards: MatchCards = {
    now,
    badges: teamBadges,
    reminders,
    onPlay: handlePlay,
    onChannels: (match, anchor) => setMenu({ match, anchor })
  }

  /** Another list starts at its top, under the bar, rather than where the last one was left. */
  const startList = (): void => {
    const page = document.getElementById('page')
    if (!page || !barTop.current) return
    const offset = barTop.current.getBoundingClientRect().top - page.getBoundingClientRect().top
    if (offset < 0) page.scrollBy({ top: offset, behavior: 'instant' })
  }
  const handleView = (view: SportView): void => {
    startList()
    board.show(view)
  }
  const handleSport = (sport: Sport | null): void => {
    startList()
    board.pick(sport)
  }
  const handleSeeUpcoming = (): void => {
    board.showUpcoming()
    /* The list opens with the next frame; the page and the keyboard go to it then. */
    window.requestAnimationFrame(() => {
      const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      upcomingHeading.current?.focus({ preventScroll: true })
      /* The section, not its heading: a heading that clips its text has its scroll margin ignored, and lands under the bar. */
      upcomingHeading.current?.closest('section')?.scrollIntoView({ block: 'start', behavior: isStill ? 'instant' : 'smooth' })
    })
  }

  const channelRow =
    sportChannels.length > 0 ? (
      <div className="sport-channels">
        <Row title={t('row.sportChannels')} onSeeAll={onSeeChannels}>
          {sportChannels.map((channel) => (
            <ChannelPlate key={channel.id} channel={channel} onPlay={() => onPlayChannel(channel)} />
          ))}
        </Row>
      </div>
    ) : null

  if (!board.hasEntries) {
    return (
      <main className="shell">
        <h1 className="sr-only">{t('nav.sports')}</h1>
        <div className="sport-band pb-[var(--section-gap)]">
          {hasFailed ? (
            <div className="grid min-h-[460px] place-items-center rounded-[28px] bg-surf p-9">
              <NoticeCard
                layout="stacked"
                title={t('sport.errorTitle')}
                message={t('sport.errorBody')}
                actions={[{ label: t('common.retry'), onClick: onRetry }]}
              />
            </div>
          ) : (
            <FeatureMatch entry={null} cards={cards} />
          )}
        </div>
        {channelRow}
        <SportCredits credits={credits} />
      </main>
    )
  }

  const live = board.shown.filter((entry) => entry.live)
  const upcoming = board.shown.filter((entry) => !entry.live)
  const isLiveOpen = board.open === 'live'
  const isUpcomingOpen = board.open === 'upcoming'
  const liveTitle = t('sport.section.live')
  const upcomingTitle = t(isAllEvening(upcoming) ? 'sport.tonight' : 'sport.laterToday')
  const replaysTitle = t('sport.replays')

  const today = (
    <div className="pt-5">
      {live.length > 0 ? (
        <SportSection
          title={liveTitle}
          note={gamesText(live.length)}
          isLive
          isExpanded={isLiveOpen}
          onSeeAll={live.length > columns * LIVE_LINES ? () => board.toggle('live') : undefined}
        >
          {isLiveOpen ? (
            <MatchList label={liveTitle} entries={live} columns={columns} cards={cards} hasHeadings={false} />
          ) : (
            <MatchLine label={liveTitle} entries={firstOf(live, columns * LIVE_LINES)} columns={columns} cards={cards} />
          )}
        </SportSection>
      ) : null}
      {upcoming.length > 0 ? (
        <SportSection
          title={upcomingTitle}
          note={gamesText(upcoming.length)}
          isExpanded={isUpcomingOpen}
          onSeeAll={upcoming.length > columns ? () => board.toggle('upcoming') : undefined}
          headingRef={upcomingHeading}
        >
          {isUpcomingOpen ? (
            <div className="-mt-3">
              <MatchList label={upcomingTitle} entries={upcoming} columns={columns} cards={cards} />
            </div>
          ) : (
            <MatchLine label={upcomingTitle} entries={firstOf(upcoming, columns).sort((a, b) => a.start - b.start)} columns={columns} cards={cards} />
          )}
        </SportSection>
      ) : null}
      {/* With no game at all the large card has said so. */}
      {board.shown.length === 0 && board.featured ? (
        <p className="px-[var(--pad)] pt-1 pb-[var(--section-gap)] text-16 font-medium text-tx2">{t('sport.noneDay')}</p>
      ) : null}
      {board.replays.length > 0 ? (
        <SportSection title={replaysTitle} onSeeAll={() => handleView('replays')}>
          <MatchLine label={replaysTitle} entries={firstOf(board.replays, columns)} columns={columns} cards={cards} />
        </SportSection>
      ) : null}
      {channelRow}
    </div>
  )

  const listTitle = board.view === 'replays' ? replaysTitle : t('time.tomorrow')
  const list = (
    <section className="scroll-mt-20 pb-[var(--section-gap)]">
      <h2 ref={upcomingHeading} tabIndex={-1} className="sr-only">
        {listTitle}
      </h2>
      {board.shown.length > 0 ? (
        /* Another view or sport is another list: how far the last one was drawn is not this one's. */
        <MatchList key={`${board.view}-${board.sport}`} label={listTitle} entries={board.shown} columns={columns} cards={cards} hasDays={board.view === 'replays'} />
      ) : (
        <p className="px-[var(--pad)] pt-6 text-16 font-medium text-tx2">{t(board.view === 'replays' ? 'sport.replays.none' : 'sport.noneDay')}</p>
      )}
    </section>
  )

  return (
    <main className="shell">
      <h1 className="sr-only">{t('nav.sports')}</h1>
      <div className="sport-band">
        <FeatureMatch entry={board.featured} cards={cards} />
        {board.next.length > 0 ? (
          <NextMatches entries={board.next} now={now} reminders={reminders} onPlay={handlePlay} onSeeAll={handleSeeUpcoming} />
        ) : null}
      </div>

      <div ref={barTop} aria-hidden="true" />
      <div className="sport-bar">
        <ChipScroller label={t('sport.filter.label')} reveal={board.sport ?? 'all'}>
          {board.total > 0 ? (
            <Chip
              size="large"
              label={t('sport.all')}
              count={count(board.total)}
              spoken={`${t('sport.all')}, ${gamesText(board.total)}`}
              art={SPORT_ART.all}
              pressed={board.sport === null}
              onPress={() => handleSport(null)}
            />
          ) : null}
          {board.sports.map((item) => (
            <Chip
              key={item.sport}
              size="large"
              label={t(SPORT_LABEL[item.sport])}
              count={count(item.count)}
              spoken={[t(SPORT_LABEL[item.sport]), gamesText(item.count), ...(item.live > 0 ? [t('sport.liveCount', { n: count(item.live) })] : [])].join(', ')}
              art={SPORT_ART[item.sport] ?? null}
              pressed={board.sport === item.sport}
              onPress={() => handleSport(item.sport)}
            />
          ))}
        </ChipScroller>
        <div className="flex-none">
          <Segmented
            tone="quiet"
            label={t('sport.day')}
            options={[
              { value: 'today', text: t('time.today') },
              { value: 'tomorrow', text: t('time.tomorrow') },
              { value: 'replays', text: replaysTitle }
            ]}
            value={board.view}
            onSelect={handleView}
          />
        </div>
      </div>

      {board.view === 'today' ? today : list}
      <SportCredits credits={credits} />
      <ChannelsMenu open={menu} onPlay={handlePlay} onClose={() => setMenu(null)} />
    </main>
  )
}
