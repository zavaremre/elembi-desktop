import { useT } from '@/i18n'

interface SeeAllCardProps {
  title: string
  onClick: () => void
}

/** The last card of a row that is only the start of a long list: a poster-sized tile, an arrow, "See all". */
export function SeeAllCard({ title, onClick }: SeeAllCardProps): React.JSX.Element {
  const t = useT()
  return (
    <button type="button" onClick={onClick} aria-label={`${t('common.seeAll')}: ${title}`} className="block w-[var(--poster-w)] text-left">
      <span className="lift grid aspect-[2/3] w-full place-items-center rounded-[var(--radius-poster)] bg-surf">
        <span className="flex flex-col items-center gap-[calc(var(--u)*16)]">
          <span className="grid h-[max(36px,calc(var(--u)*53.33))] w-[max(36px,calc(var(--u)*53.33))] place-items-center rounded-full bg-white/9">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </span>
          <span className="text-[max(13px,calc(var(--u)*18.67))] font-medium">{t('common.seeAll')}</span>
        </span>
      </span>
    </button>
  )
}
