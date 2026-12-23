import { useShareText } from '@/hooks/useShareText'
import { useT } from '@/i18n'

interface ShareButtonProps {
  /** What is copied: a title with its plot, or a match with its hour and channel. */
  text: string
  className?: string
}

/** Copies what it is about (useShareText): a title with its plot, a match with its hour. */
export function ShareButton({ text, className = 'btn-icon is-large' }: ShareButtonProps): React.JSX.Element {
  const t = useT()
  const share = useShareText()
  return (
    <button type="button" onClick={() => share(text)} aria-label={t('share.label')} title={t('share.label')} className={className}>
      <svg
        width={16}
        height={16}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 15V4M8 7.5 12 3.5l4 4M6 11.5H5v9h14v-9h-1" />
      </svg>
    </button>
  )
}
