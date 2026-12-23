import { useToast } from './toast/ToastContext'
import { useT } from '@/i18n'

/** The clipboard bridge refuses more than 2000 characters; a long plot is cut before it reaches that. */
const MAX_LENGTH = 1500

interface ShareButtonProps {
  /** What is copied: a title with its plot, or a match with its hour and channel. */
  text: string
  className?: string
}

const shortened = (text: string): string =>
  text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH).trimEnd()}…` : text

/**
 * Sharing on a computer: the text goes to the clipboard, ready to paste into a chat. No link, as on the phones:
 * the app has no page of its own, and its titles belong to this viewer's provider.
 */
export function ShareButton({ text, className = 'btn-icon is-large' }: ShareButtonProps): React.JSX.Element {
  const t = useT()
  const toast = useToast()

  const handleShare = (): void => {
    window.elembi.app
      .copyText(shortened(text))
      .then((copied) => {
        if (copied) toast(t('share.copied'))
      })
      .catch((error: unknown) => console.warn('[share] could not copy the text:', error))
  }

  return (
    <button type="button" onClick={handleShare} aria-label={t('share.label')} title={t('share.label')} className={className}>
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
