import { useT } from '@/i18n'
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
 * One sport to narrow the Sports page to, as the TV's chips (apps/tv-android sport/SportPage.kt sportChip):
 * a 50 px pill with the sport's picture in a circle, its name and its count, white when chosen or pointed at.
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
      className={`group/chip flex h-[max(36px,calc(var(--u)*50))] flex-none items-center gap-[calc(var(--u)*10)] rounded-full pr-[calc(var(--u)*16)] text-[max(13.5px,calc(var(--u)*19))] transition-colors duration-150 ${
        art ? 'pl-[calc(var(--u)*10)]' : 'pl-[calc(var(--u)*18)]'
      } ${selected ? 'bg-white font-semibold text-ink' : 'bg-white/10 font-medium text-tx hover:bg-white hover:font-semibold hover:text-ink'}`}
    >
      {art ? <img src={art} alt="" className="h-[max(22px,calc(var(--u)*30))] w-[max(22px,calc(var(--u)*30))] rounded-full object-cover" /> : null}
      <span aria-hidden="true">{label}</span>
      <span
        aria-hidden="true"
        className={`text-[max(12px,calc(var(--u)*16))] font-semibold tabular-nums ${selected ? 'text-ink/55' : 'text-white/55 group-hover/chip:text-ink/55'}`}
      >
        {format(matches)}
      </span>
    </button>
  )
}
