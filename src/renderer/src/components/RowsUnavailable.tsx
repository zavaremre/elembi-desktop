import { useT } from '@/i18n'

interface RowsUnavailableProps {
  /** The headings of the rows that are not shown, in page order. */
  titles: string[]
  /** Why, as the main process worded it (never with a status code). */
  message: string
}

/**
 * The one calm line left where rows that failed for one reason were (TMDB's popular films and series): their names
 * once and the reason once, in the page's quiet grey, instead of an error card per row. Not a live region: the page
 * still has its content, this only says what is missing.
 */
export function RowsUnavailable({ titles, message }: RowsUnavailableProps): React.JSX.Element {
  const t = useT()
  const rows = new Intl.ListFormat(t('locale'), { style: 'long', type: 'conjunction' }).format(titles)
  /* The main process's reasons are written without a full stop (they also end other sentences); this one stands alone. */
  const reason = /[.!?…]$/.test(message) ? message : `${message}.`
  return (
    <div className="px-[var(--pad)] pb-[calc(var(--u)*40)]">
      <p className="flex max-w-[min(calc(var(--u)*1100),100%)] items-start gap-[max(10px,calc(var(--u)*14))] text-[max(13px,calc(var(--u)*18))] leading-[1.45] font-medium text-tx3">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
          className="mt-[0.15em] h-[1.2em] w-[1.2em] flex-none"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5.5" />
          <path d="M12 7.5h.01" />
        </svg>
        <span>
          <span className="font-semibold text-tx2">{t('rows.unavailable', { rows })}</span> {reason}
        </span>
      </p>
    </div>
  )
}
