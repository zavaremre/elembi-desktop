import { useT } from '@/i18n'
import { SportIcon } from '@/components/SportIcon'
import type { Sport } from '@shared/types'
import { SPORT_ART } from './sportArt'

interface SportCardProps {
  sport: Sport | 'all'
  label: string
  /** The day's matches of the sport, and how many of them are on now. */
  matches: number
  live: number
  selected: boolean
  onSelect: () => void
}

/**
 * One sport to narrow the Sports page to, as the TV's chips (board "02 · Spor"): the sport's picture in a
 * small circle, its name and its count, white when chosen. A red dot marks a sport with a match on now.
 */
export function SportCard({ sport, label, matches, live, selected, onSelect }: SportCardProps): React.JSX.Element {
  const t = useT()
  const format = (n: number): string => n.toLocaleString(t('locale'))
  const art = SPORT_ART[sport]
  const spoken = [label, t('sport.matchCount', { n: format(matches) })]
  if (live > 0) spoken.push(t('sport.liveCount', { n: format(live) }))

  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      aria-label={spoken.join(', ')}
      onClick={onSelect}
      className="chip h-10 flex-none gap-2.5 pr-4 pl-1.5"
    >
      {art ? (
        <img src={art} alt="" className="h-7 w-7 rounded-full object-cover" />
      ) : (
        <span className="grid h-7 w-7 place-items-center rounded-full bg-white/10" aria-hidden="true">
          <SportIcon category={sport} size={16} />
        </span>
      )}
      <span aria-hidden="true">{label}</span>
      <span aria-hidden="true" className={`flex items-center gap-1 text-[13px] font-semibold tabular-nums ${selected ? 'text-ink/55' : 'text-white/50'}`}>
        {live > 0 ? <i className="h-1.5 w-1.5 rounded-full bg-live" /> : null}
        {format(matches)}
      </span>
    </button>
  )
}
