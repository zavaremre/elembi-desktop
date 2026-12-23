import { useT } from '@/i18n'

/** "‹ Geri" on the page's own picture, in place of the header's round one. */
export function BackPill({ onBack }: { onBack: () => void }): React.JSX.Element {
  const t = useT()
  return (
    <button type="button" onClick={onBack} className="title-back">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m15 6-6 6 6 6" />
      </svg>
      {t('shell.back')}
    </button>
  )
}
