const PATHS = {
  /** Another page of the app. */
  open: 'm9 6 6 6-6 6',
  /** Leaves the app for the browser. */
  leave: 'M8 16 16 8M9.5 8H16v6.5'
} as const

/** What a row that can be pressed ends with. */
export function SettingsIcon({ icon }: { icon: keyof typeof PATHS }): React.JSX.Element {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-none text-tx3"
    >
      <path d={PATHS[icon]} />
    </svg>
  )
}
