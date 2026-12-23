interface CheckGlyphProps {
  /** What the check says, for a screen reader; left out where the control already says it. */
  label?: string
  className?: string
}

export function CheckGlyph({ label, className = 'size-4' }: CheckGlyphProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`flex-none ${className}`}
    >
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}
