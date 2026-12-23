interface RemoveButtonProps {
  /** What it takes away, by name: a list holds many of these. */
  label: string
  onRemove: () => void
}

/** The ✕ that takes one row out of a list. */
export function RemoveButton({ label, onRemove }: RemoveButtonProps): React.JSX.Element {
  return (
    <button type="button" onClick={onRemove} aria-label={label} className="remove-button">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  )
}
