import { useWindowedList } from '@/hooks/useWindowedList'
import { useLocale, useT } from '@/i18n'
import { clock } from '@/lib/fmt'
import { boardSections, flattenSections, POSTER, type BoardEntry, type BoardSection } from '@/lib/sportBoard'
import { isTomorrow } from '@/lib/sportPage'
import { MatchLine, type MatchCards } from './MatchLine'

interface MatchListProps {
  label: string
  entries: BoardEntry[]
  columns: number
  cards: MatchCards
  /** False where the heading over the list already says it all (the games on now). */
  hasHeadings?: boolean
  /** Says "Yarın" before the hours of the next day, for a list that runs over midnight. */
  hasDays?: boolean
}

/**
 * Every game of a list, hundreds of them on a busy day: by kick-off hour, a few quiet hours together under one heading
 * (boardSections), drawing only the lines near the window (useWindowedList).
 */
export function MatchList({ label, entries, columns, cards, hasHeadings = true, hasDays = false }: MatchListProps): React.JSX.Element {
  const t = useT()
  const locale = useLocale()
  const sections = boardSections(entries, cards.now, new Intl.Collator(locale), columns)
  const items = flattenSections(sections, columns).filter((item) => hasHeadings || item.kind === 'row')
  const heights = items.map((item) => (item.kind === 'header' ? POSTER.heading : POSTER.height + POSTER.gap))
  const { listRef, offsets, range } = useWindowedList(heights)

  const titleOf = (section: BoardSection): string => {
    if (section.kind === 'live') return t('sport.section.live')
    if (section.kind === 'onAir') return t('sport.section.onAir')
    const hours = section.from === section.to ? clock(section.from) : `${clock(section.from)} – ${clock(section.to)}`
    return hasDays && isTomorrow(section.from, cards.now) ? `${t('time.tomorrow')} ${hours}` : hours
  }

  return (
    <div ref={listRef} role="list" aria-label={label} className="relative" style={{ height: Math.max(0, (offsets.at(-1) ?? 0) - POSTER.gap) }}>
      {items.slice(range[0], range[1]).map((item, index) => {
        const top = offsets[range[0] + index] ?? 0
        if (item.kind === 'row') return <MatchLine key={item.key} entries={item.entries} columns={columns} cards={cards} className="absolute inset-x-0" style={{ top }} />
        return (
          <div key={item.key} role="listitem" className="absolute inset-x-0 flex items-end gap-3 px-[var(--pad)] pb-3.5" style={{ top, height: POSTER.heading }}>
            <h3 className="text-16 leading-6 font-semibold tabular-nums">{titleOf(item.section)}</h3>
            <span className="section-meta leading-6">{t('sport.matchCount', { n: item.section.entries.length.toLocaleString(t('locale')) })}</span>
          </div>
        )
      })}
    </div>
  )
}
