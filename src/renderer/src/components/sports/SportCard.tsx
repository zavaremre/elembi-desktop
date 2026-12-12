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
 * One sport to narrow the Sports page to, as on the phone: a card that is all
 * picture, its name on a label at the foot and its match count at the top,
 * with the live dot when one is on. The chosen one takes a white edge and a
 * white label, so it reads as picked at a glance.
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
      className={`group relative h-[92px] w-[148px] flex-none overflow-hidden rounded-[14px] bg-surf text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-tx`}
    >
      {art ? (
        <img
          src={art}
          alt=""
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-tx3" aria-hidden="true">
          <SportIcon category={sport} />
        </span>
      )}
      {/* Darkens the foot so the label stands off any picture. */}
      <span className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent to-55%" aria-hidden="true" />
      <span
        className="absolute top-2 right-2 flex h-5 items-center gap-1 rounded-full bg-black/45 px-2 text-[11px] font-bold text-white tabular-nums backdrop-blur-sm"
        aria-hidden="true"
      >
        {live > 0 ? <i className="h-1.5 w-1.5 rounded-full bg-live" /> : null}
        {format(matches)}
      </span>
      {/* The edge is drawn inside, over the picture: the scrolling row clips anything outside the card. */}
      <span
        className={`pointer-events-none absolute inset-0 rounded-[14px] ring-inset ${selected ? 'ring-2 ring-tx' : 'ring-1 ring-line'}`}
        aria-hidden="true"
      />
      <span
        className={`absolute bottom-2 left-2 flex h-6 max-w-[132px] items-center truncate rounded-full px-2.5 text-[12px] font-bold ${
          selected ? 'bg-tx text-ink' : 'bg-black/45 text-white backdrop-blur-sm'
        }`}
        aria-hidden="true"
      >
        {label}
      </span>
    </button>
  )
}
