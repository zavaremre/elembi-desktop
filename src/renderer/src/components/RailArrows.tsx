import { useT } from '@/i18n'

interface RailArrowsProps {
  /** The section they move, read out with them. */
  title: string
  canLeft: boolean
  canRight: boolean
  onScroll: (direction: -1 | 1) => void
}

/**
 * The two arrows of a section's heading. With an ordinary mouse they are the only way to move a rail
 * (useRailScroll.ts), so no window is too narrow for them. The one with nothing further that way stays,
 * dimmed: the other would otherwise jump under the pointer.
 */
export function RailArrows({ title, canLeft, canRight, onScroll }: RailArrowsProps): React.JSX.Element {
  const t = useT()
  return (
    <span className="flex gap-[calc(var(--u)*10.67)]">
      <button type="button" disabled={!canLeft} onClick={() => onScroll(-1)} aria-label={`${title}: ${t('rail.prev')}`} title={t('rail.prev')} className="btn-icon is-rail">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m15 6-6 6 6 6" />
        </svg>
      </button>
      <button type="button" disabled={!canRight} onClick={() => onScroll(1)} aria-label={`${title}: ${t('rail.next')}`} title={t('rail.next')} className="btn-icon is-rail">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>
    </span>
  )
}
