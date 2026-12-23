import { useT } from '@/i18n'

interface SeeAllLinkProps {
  /** The section it belongs to, read out with it: a page has a dozen of these. */
  title: string
  /** Where the rest is not a list: "Devamını oku". */
  label?: string
  /** Set where the rest opens in the page itself, under the heading: the link then says "Show less" while it is open. */
  isExpanded?: boolean
  onClick: () => void
}

const CHEVRON = { onward: 'm9 6 6 6-6 6', open: 'm6 15 6-6 6 6', closed: 'm6 9 6 6 6-6' }

/** "See all ›" at the right of a section's heading. */
export function SeeAllLink({ title, label: ownLabel, isExpanded, onClick }: SeeAllLinkProps): React.JSX.Element {
  const t = useT()
  const label = ownLabel ?? t(isExpanded ? 'common.less' : 'common.seeAll')
  const direction = isExpanded === undefined ? 'onward' : isExpanded ? 'open' : 'closed'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label}: ${title}`}
      aria-expanded={isExpanded}
      className="flex min-h-8 items-center gap-[calc(var(--u)*8)] rounded-full text-14 font-medium whitespace-nowrap text-tx/80 transition-colors duration-150 hover:text-tx"
    >
      {label}
      <svg className="h-[max(12px,calc(var(--u)*18.67))] w-[max(12px,calc(var(--u)*18.67))]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={CHEVRON[direction]} />
      </svg>
    </button>
  )
}
