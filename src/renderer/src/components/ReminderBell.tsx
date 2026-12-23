import { useT } from '@/i18n'

interface ReminderBellProps {
  /** What it reminds of, for the button's name. */
  title: string
  isSet: boolean
  /** The size of the round buttons it stands beside in a large card. */
  isLarge?: boolean
  /** When it goes off, said in place of "Kurulu": a film's or series' time is the viewer's own choice. */
  when?: string
  /** Pressing it asks for a time rather than switching it. */
  opensDialog?: boolean
  onToggle: () => void
}

/** The round bell beside a match or a programme to come: glass, and filled on a light plate once it is set. */
export function ReminderBell({ title, isSet, isLarge = false, when, opensDialog = false, onToggle }: ReminderBellProps): React.JSX.Element {
  const t = useT()
  const label = isSet && when ? t('reminder.title.setAt', { when }) : t(isSet ? 'match.reminded' : 'match.remind')
  return (
    <button
      type="button"
      aria-pressed={isSet}
      aria-haspopup={opensDialog ? 'dialog' : undefined}
      aria-label={`${label}, ${title}`}
      title={label}
      onClick={onToggle}
      className={`btn-icon ${isLarge ? 'is-large' : 'is-bell'}`}
    >
      <svg
        width={isLarge ? 18 : 16}
        height={isLarge ? 18 : 16}
        viewBox="0 0 24 24"
        fill={isSet ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
        <path d="M13.7 21a2 2 0 0 1-3.4 0" />
      </svg>
    </button>
  )
}
