import { useT, type Key } from '@/i18n'
import { clock, matchDay } from '@/lib/fmt'
import type { FixtureTag, Match } from '@shared/types'

const TAG_LABEL: Record<FixtureTag, Key> = {
  live: 'match.live',
  scheduled: 'match.notStarted',
  replay: 'match.replay',
  highlights: 'match.highlights'
}

/* The guide is full of tape-delay and highlight slots, so the tag is what tells them apart. */
const TAG_STYLE: Record<FixtureTag, string> = {
  live: 'bg-live text-white',
  /* Quiet: a match still to come is the usual case, and the accent is for what to do. */
  scheduled: 'border border-line text-tx2',
  replay: 'border border-line bg-white/8 text-tx2',
  highlights: 'border border-line bg-white/8 text-tx2'
}

const initials = (name: string): string =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] ?? '')
    .join('')
    .toLocaleUpperCase('tr')

interface MatchRowProps {
  match: Match
  badges: Map<string, string>
  /** Passed in so a page of rows moves on together as kick-offs come and go. */
  now: number
  reminded: boolean
  onPlay: () => void
  onRemind: () => void
}

function Badge({ name, badge }: { name: string; badge?: string }): React.JSX.Element {
  return badge ? (
    <img src={badge} alt="" loading="lazy" className="h-7 w-7 flex-none object-contain" />
  ) : (
    <span className="grid h-7 w-7 flex-none place-items-center rounded-[8px] bg-white/8 text-[10px] font-black text-tx2" aria-hidden="true">
      {initials(name)}
    </span>
  )
}

/**
 * A fixture in the sports page's list: when, who, where, and the one thing to
 * do with it, which is watching once it is on and a reminder until then.
 */
export function MatchRow({ match, badges, now, reminded, onPlay, onRemind }: MatchRowProps): React.JSX.Element {
  const t = useT()
  const upcoming = match.start > now
  const onAir = match.start <= now && match.stop > now
  /* Worked out against the clock rather than taken from the list, which was
     read when the page loaded: a match that has kicked off since is live now. */
  const isRecorded = match.tag === 'replay' || match.tag === 'highlights'
  const tag: FixtureTag = isRecorded ? match.tag : onAir ? 'live' : 'scheduled'

  return (
    <article className="flex min-h-[78px] flex-none items-center gap-4 rounded-[14px] px-3.5 py-3 transition-colors hover:bg-white/5">
      <div className="flex w-[58px] flex-none flex-col items-center gap-1">
        {/* Once the feed has a score it says more than the kick-off time, which the day line below still dates. */}
        {match.score ? (
          <span className="mono text-[17px] leading-none font-semibold text-tx tabular-nums" aria-label={t('match.score', { home: match.score.home, away: match.score.away })}>
            {match.score.home}–{match.score.away}
          </span>
        ) : (
          <span className="mono text-[17px] leading-none text-tx">{clock(match.start)}</span>
        )}
        <span className="mono text-[10px] leading-none tracking-[0.07em] text-tx3 uppercase">{matchDay(match.start, t)}</span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="mono truncate text-[10.5px] tracking-[0.1em] text-tx3 uppercase">
          {match.league} · {match.channelName}
        </div>
        <div className="mt-1.5 flex min-w-0 items-center gap-2.5 text-[15.5px] font-bold">
          <Badge name={match.home} badge={match.homeLogo ?? badges.get(match.home)} />
          <span className="truncate">{match.home}</span>
          <span className="flex-none text-tx3">–</span>
          <span className="truncate">{match.away}</span>
          <Badge name={match.away} badge={match.awayLogo ?? badges.get(match.away)} />
        </div>
      </div>

      <span
        className={`mono flex flex-none items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold tracking-[0.07em] ${TAG_STYLE[tag]}`}
      >
        {tag === 'live' ? <i className="pulse" /> : null}
        {t(TAG_LABEL[tag])}
      </span>

      {upcoming ? (
        <button
          type="button"
          onClick={onRemind}
          aria-pressed={reminded}
          className={`flex h-9 w-[118px] flex-none items-center justify-center gap-1.5 rounded-[10px] border text-[12.5px] font-bold ${
            reminded ? 'border-acc/50 bg-acc/15 text-acc' : 'border-line bg-white/10 hover:bg-white/14'
          }`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
            <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
            <path d="M13.7 21a2 2 0 0 1-3.4 0" />
          </svg>
          {reminded ? t('match.reminded') : t('match.remind')}
        </button>
      ) : (
        <button
          type="button"
          onClick={onPlay}
          className={`flex h-9 w-[118px] flex-none items-center justify-center gap-1.5 rounded-[10px] text-[12.5px] font-bold ${
            tag === 'live' ? 'bg-live text-white hover:brightness-110' : 'border border-line bg-white/10 hover:bg-white/14'
          }`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
          {onAir ? t('match.watch') : t('match.openChannel')}
        </button>
      )}
    </article>
  )
}
