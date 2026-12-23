/** The board's play mark: rounded, and filling its box, so it is as large as the size it is given. */
export function PlayGlyph(): React.JSX.Element {
  return (
    <svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
      <path d="M3 1.7v10.6c0 .6.7 1 1.2.6l8-5.3c.5-.3.5-.9 0-1.2l-8-5.3C3.7.8 3 1.1 3 1.7z" />
    </svg>
  )
}
