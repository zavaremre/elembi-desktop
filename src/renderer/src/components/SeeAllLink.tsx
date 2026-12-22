import { useT } from '@/i18n'

interface SeeAllLinkProps {
  /** The section it belongs to, read out with it: a page has a dozen of these. */
  title: string
  onClick: () => void
}

/** "See all ›" at the right of a section's heading. */
export function SeeAllLink({ title, onClick }: SeeAllLinkProps): React.JSX.Element {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${t('common.seeAll')}: ${title}`}
      className="flex min-h-8 items-center gap-[calc(var(--u)*8)] rounded-full text-[max(13px,calc(var(--u)*18.67))] font-medium whitespace-nowrap text-tx/80 transition-colors duration-150 hover:text-tx"
    >
      {t('common.seeAll')}
      <svg className="h-[max(12px,calc(var(--u)*18.67))] w-[max(12px,calc(var(--u)*18.67))]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m9 6 6 6-6 6" />
      </svg>
    </button>
  )
}
