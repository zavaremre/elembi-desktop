import { useId } from 'react'
import { ReminderBell } from '@/components/ReminderBell'
import { ShareButton } from '@/components/ShareButton'
import { useCompetitionLabel } from '@/hooks/useCompetitionLabel'
import { useLocale, useT } from '@/i18n'
import { shortChannelName } from '@/lib/channels'
import { clock, matchDay } from '@/lib/fmt'
import { minuteOf } from '@/lib/matchClock'
import { matchReminder } from '@/lib/reminders'
import type { BoardEntry } from '@/lib/sportBoard'
import { matchShareText, startsText } from '@/lib/sportPage'
import { turkishLocative } from '@/lib/turkishLocative'
import { FeatureSide } from './FeatureSide'
import type { MatchCards } from './MatchLine'

interface FeatureGameProps {
  entry: BoardEntry
  cards: MatchCards
}

/** The game in the large card: its state and league, the two sides with the score (or the kick-off), and what can be done. */
export function FeatureGame({ entry, cards }: FeatureGameProps): React.JSX.Element {
  const t = useT()
  const locale = useLocale()
  const titleId = useId()
  const competitionOf = useCompetitionLabel()
  const { now, badges, reminders, onPlay, onChannels } = cards
  const { match, live } = entry
  const isAwaited = live && match.clock === 'awaited'
  /* A score is the feed's or none: without one the kick-off stands in its place, as for a game to come. */
  const score = live && !isAwaited ? match.score : null
  const minute = minuteOf(match.clock)
  const channel = shortChannelName(match.channelName)
  const others = match.alternatives?.length ?? 0
  const teams = `${match.home} – ${match.away}`
  const competition = competitionOf(match)
  const starts = startsText(entry.start, now, t)

  /** Where the game is, as far as the feed tells; else since when it has been on. */
  const progress = (): string | null => {
    if (match.clock === 'halftime') return t('match.halftime')
    if (minute) return t('sport.minute', { minute })
    return score ? t('match.kickoff', { time: clock(entry.start) }) : null
  }
  const state = live ? progress() : `${starts.slice(0, 1).toLocaleUpperCase(locale)}${starts.slice(1)}`

  return (
    <article aria-labelledby={titleId} className="relative flex min-h-0 flex-1 flex-col">
      <h2 id={titleId} className="sr-only">
        {[teams, score ? t('match.score', { home: score.home, away: score.away }) : clock(entry.start)].join(', ')}
      </h2>
      <p className="flex items-center gap-3.5 text-14 leading-[18px] font-semibold whitespace-nowrap">
        {live && !isAwaited ? (
          <span className="flex flex-none items-center gap-2 text-live">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-live" />
            {t('match.live')}
          </span>
        ) : null}
        {isAwaited ? <span className="flex-none text-white/75">{t('match.awaited')}</span> : null}
        {state && !isAwaited ? <span className="flex-none tabular-nums">{state}</span> : null}
        <span title={competition} className="min-w-0 truncate text-white/75">
          {competition}
        </span>
      </p>

      <div aria-hidden="true" className="mt-auto flex items-start gap-[22px]">
        <FeatureSide name={match.home} crest={match.homeLogo ?? badges.get(match.home)} />
        <span className="sport-score">{score ? `${score.home}–${score.away}` : clock(entry.start)}</span>
        <FeatureSide name={match.away} crest={match.awayLogo ?? badges.get(match.away)} />
      </div>

      <div className="mt-7 flex items-center gap-2.5">
        <button type="button" onClick={() => onPlay(match, match.channelId)} title={match.channelName} className="btn-primary min-w-0">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 4.5v15l12-7.5z" />
          </svg>
          <span className="truncate">{t(live ? 'sport.watchOn' : 'sport.openOn', { channel, locative: turkishLocative(channel) })}</span>
        </button>
        {others > 0 ? (
          <button
            type="button"
            aria-haspopup="menu"
            aria-label={`${t('sport.otherChannel', { n: others })} ${others}, ${teams}`}
            onClick={(event) => onChannels(match, event.currentTarget)}
            className="btn-glass is-plain flex-none whitespace-nowrap"
          >
            {t('sport.otherChannel', { n: others })}
            <span className="font-medium text-white/70 tabular-nums">{others}</span>
          </button>
        ) : null}
        {live ? null : (
          <ReminderBell title={teams} isSet={reminders.has(match)} isLarge onToggle={() => reminders.toggle(matchReminder(match, competition))} />
        )}
        <ShareButton text={matchShareText(match, competition, `${matchDay(entry.start, t)} ${clock(entry.start)}`)} />
      </div>
    </article>
  )
}
