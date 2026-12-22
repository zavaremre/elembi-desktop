import { useLocale, useT, type Translate } from '@/i18n'
import { useCompetitionLabel } from '@/hooks/useCompetitionLabel'
import { shortChannelName } from '@/lib/channels'
import { clock } from '@/lib/fmt'
import { liveBadge, minuteOf } from '@/lib/matchClock'
import { POSTER, posterState, type BoardEntry, type PosterState } from '@/lib/sportBoard'
import type { Match } from '@shared/types'
import { FieldLines } from './FieldLines'
import { TeamPlate } from './TeamPlate'

interface MatchPosterProps {
  entry: BoardEntry
  now: number
  badges: Map<string, string>
  reminded: boolean
  onRemind: (match: Match) => void
  onPlay: (match: Match, channelId: number) => void
  /** Opens the list of every channel the match is on, under the button pressed. */
  onChannels: (match: Match, anchor: HTMLElement) => void
}

/**
 * The lines under the score or kick-off: "CANLI · 67'", "BAŞLAMADI", or "TEKRAR YAYIN" over "Canlısı dün 22:45". A live
 * game whose minute is not known says when it kicked off, unless that is what stands above.
 */
function stateLines(state: PosterState, match: Match, t: Translate): string[] {
  if (state.kind === 'live') {
    const isKickoffShown = !match.score || state.clock !== null
    return [liveBadge(state.clock, t), ...(isKickoffShown ? [] : [t('match.kickoff', { time: clock(match.start) })])]
  }
  if (state.kind === 'upcoming') return [t('match.notStarted')]
  const aired = state.aired ? t(state.aired.earlierDay ? 'sport.replays.airedYesterday' : 'sport.replays.aired', { time: clock(state.aired.at) }) : null
  return [t(state.tag === 'replay' ? 'match.replay' : 'match.highlights'), ...(aired ? [aired] : [])]
}

/** The state as a screen reader says it: "canlı 67. dakika, skor 1–1", "20:45'te başlayacak", "tekrar yayın, canlısı dün 22:45". */
function spokenState(state: PosterState, match: Match, t: Translate, locale: string, lines: readonly string[]): string {
  if (state.kind === 'upcoming') return t('sport.spoken.startsAt', { time: clock(match.start) })
  if (state.kind === 'recorded') return lines.map((line) => line.toLocaleLowerCase(locale)).join(', ')
  if (state.clock === 'awaited') return t('sport.spoken.awaited', { time: clock(match.start) })
  const minute = minuteOf(state.clock)
  const said =
    state.clock === 'halftime'
      ? t('sport.spoken.halfTime')
      : minute
        ? t('sport.spoken.liveMinute', { minute })
        : t('sport.spoken.liveSince', { time: clock(match.start) })
  return match.score ? `${said}, ${t('match.score', { home: match.score.home, away: match.score.away }).toLocaleLowerCase(locale)}` : said
}

/**
 * One game as the Sport page's card (P2 · Saha çizgileri, Emre 2026-12-20): a 150 px field with the sport's lines,
 * the two crests on light plates and between them the score (live) or kick-off with the state under it; below, the
 * two sides, the competition, and the first channel as a full-width button (light while it can be watched now), "+N"
 * for the others and, for a game to come, the reminder. No team colours. The channel button covers the card, so a
 * press anywhere on it opens the channel; the other buttons sit above it.
 */
export function MatchPoster({ entry, now, badges, reminded, onRemind, onPlay, onChannels }: MatchPosterProps): React.JSX.Element {
  const t = useT()
  const locale = useLocale()
  const competitionOf = useCompetitionLabel()
  const { match } = entry
  const state = posterState(entry)
  const lines = stateLines(state, match, t)
  const onAir = entry.start <= now
  const upcoming = !onAir && state.kind === 'upcoming'
  const others = match.alternatives?.length ?? 0
  const channel = shortChannelName(match.channelName)
  const teams = `${match.home} – ${match.away}`
  const isAwaited = state.kind === 'live' && state.clock === 'awaited'
  const middle = state.kind === 'live' && match.score && !isAwaited ? `${match.score.home} – ${match.score.away}` : clock(match.start)
  const action = t(onAir ? 'sport.card.watchOn' : 'sport.playOn', { channel })

  return (
    <div
      role="listitem"
      className="group/poster relative flex flex-col overflow-hidden rounded-[calc(var(--sk)*22)] border border-white/7 bg-surf transition-[translate,filter,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-white/12 hover:brightness-[1.08] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      style={{ height: `calc(var(--sk) * ${POSTER.height})` }}
    >
      <div className="relative flex-none overflow-hidden bg-white/[0.03]" style={{ height: `calc(var(--sk) * ${POSTER.field})` }}>
        <FieldLines sport={match.sport} />
        <div className="absolute inset-0 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-[calc(var(--sk)*10)] px-[calc(var(--sk)*22)]">
          <TeamPlate name={match.home} crest={match.homeLogo ?? badges.get(match.home)} />
          <span className="flex min-w-0 flex-col items-center gap-[calc(var(--sk)*4)] text-center">
            <span className="text-[calc(var(--sk)*24)] leading-[calc(var(--sk)*30)] font-extrabold whitespace-nowrap tabular-nums">{middle}</span>
            {lines.map((line, index) => (
              <span
                key={line}
                className={`max-w-full text-[calc(var(--sk)*11)] leading-[calc(var(--sk)*14)] tracking-[0.06em] text-balance ${
                  index > 0 ? 'font-semibold text-tx3' : state.kind === 'live' && !isAwaited ? 'font-extrabold text-live' : 'font-extrabold text-tx3'
                }`}
              >
                {line}
              </span>
            ))}
          </span>
          <TeamPlate name={match.away} crest={match.awayLogo ?? badges.get(match.away)} />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-[calc(var(--sk)*10)] px-[calc(var(--sk)*16)] pt-[calc(var(--sk)*14)] pb-[calc(var(--sk)*16)]">
        <div className="flex items-start justify-between gap-[calc(var(--sk)*8)]">
          <span className="flex min-w-0 flex-col gap-[calc(var(--sk)*2)] text-[calc(var(--sk)*15)] leading-[calc(var(--sk)*20)] font-bold">
            <span className="truncate">{match.home}</span>
            <span className="truncate">{match.away}</span>
          </span>
          {upcoming ? (
            <button
              type="button"
              onClick={() => onRemind(match)}
              aria-pressed={reminded}
              aria-label={`${t(reminded ? 'match.reminded' : 'match.remind')}, ${teams}`}
              title={t(reminded ? 'match.reminded' : 'match.remind')}
              className={`relative z-10 grid size-[calc(var(--sk)*34)] flex-none place-items-center rounded-full transition-colors duration-150 ${
                reminded ? 'bg-plate text-ink hover:bg-white' : 'bg-white/8 text-tx hover:bg-white hover:text-ink'
              }`}
            >
              <svg viewBox="0 0 24 24" fill={reminded ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true" className="size-[calc(var(--sk)*15)]">
                <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
                <path d="M13.7 21a2 2 0 0 1-3.4 0" />
              </svg>
            </button>
          ) : null}
        </div>
        <span className="truncate text-[calc(var(--sk)*11)] leading-[calc(var(--sk)*15)] font-bold tracking-[0.06em] text-tx3">{competitionOf(match, { upper: true })}</span>
        <div className="mt-auto flex gap-[calc(var(--sk)*8)]">
          <button
            type="button"
            onClick={() => onPlay(match, match.channelId)}
            aria-label={`${teams}, ${spokenState(state, match, t, locale, lines)}, ${action}`}
            title={match.channelName}
            className={`flex h-[calc(var(--sk)*34)] min-w-0 flex-1 items-center gap-[calc(var(--sk)*7)] rounded-[calc(var(--sk)*11)] px-[calc(var(--sk)*12)] text-[calc(var(--sk)*12)] font-extrabold transition-colors duration-150 after:absolute after:inset-0 after:content-[''] ${
              onAir ? 'bg-plate text-ink group-hover/poster:bg-white' : 'bg-white/8 text-tx group-hover/poster:bg-white/14'
            }`}
          >
            {onAir ? (
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-[calc(var(--sk)*10)] flex-none">
                <path d="M7 4.5v15l12-7.5z" />
              </svg>
            ) : null}
            <span className="truncate">{channel}</span>
          </button>
          {others > 0 ? (
            <button
              type="button"
              aria-haspopup="menu"
              aria-label={t('sport.channelsOf', { home: match.home, away: match.away })}
              onClick={(event) => onChannels(match, event.currentTarget)}
              className="relative z-10 h-[calc(var(--sk)*34)] flex-none rounded-[calc(var(--sk)*11)] bg-white/8 px-[calc(var(--sk)*11)] text-[calc(var(--sk)*12)] font-bold text-tx tabular-nums transition-colors duration-150 hover:bg-white hover:text-ink"
            >
              +{others}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
