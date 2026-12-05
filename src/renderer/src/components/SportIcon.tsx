import type { Sport } from '@shared/types'

/** The sports page's own entries beside the sports: everything, and the channels. */
export type SportCategory = Sport | 'all' | 'channels'

/* Drawn on a 24 grid in the header's stroke style, so they sit with its icons. */
const PATHS: Record<SportCategory, string[]> = {
  all: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
  football: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    'm12 7.6 4.2 3-1.6 4.9H9.4l-1.6-4.9z',
    'M12 7.6V3',
    'm16.2 10.6 4.3-1.4',
    'm14.6 15.5 2.7 3.7',
    'm9.4 15.5-2.7 3.7',
    'M7.8 10.6 3.5 9.2'
  ],
  basketball: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    'M3 12h18',
    'M12 3v18',
    'M5.6 5.6a9 9 0 0 1 0 12.8',
    'M18.4 5.6a9 9 0 0 0 0 12.8'
  ],
  volleyball: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    'M12 3c-1.6 3-1.6 6 0 9',
    'M12 12c3.3.2 6.2-1.2 8.3-3.7',
    'M12 12c-1.8 2.8-4.7 4.5-8 4.8'
  ],
  tennis: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    'M6 4.9c2.6 2 4 4.4 4 7.1s-1.4 5.1-4 7.1',
    'M18 4.9c-2.6 2-4 4.4-4 7.1s1.4 5.1 4 7.1'
  ],
  handball: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    'M3.6 9c5.4 1.8 11.4 1.8 16.8 0',
    'M3.6 15c5.4-1.8 11.4-1.8 16.8 0'
  ],
  motorsport: ['M5 21V4', 'M5 4h14v9H5', 'M5 8.5h14', 'M9.7 4v9', 'M14.3 4v9'],
  combat: [
    'M7 10V7a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4v5a5 5 0 0 1-5 5h-3l-3-3z',
    'M7 17h7v4H7z',
    'M11 8h4'
  ],
  other: [
    'M8 4h8v5a4 4 0 0 1-8 0z',
    'M8 6H5a3 3 0 0 0 3 4',
    'M16 6h3a3 3 0 0 1-3 4',
    'M12 13v4',
    'M8.5 20h7',
    'M10 17h4v3h-4z'
  ],
  channels: ['M3 7h18v12H3z', 'm8 3 4 4 4-4']
}

/** A sport's mark for the sports page's category column. Decorative: the label beside it names the sport. */
export function SportIcon({ category, size = 18 }: { category: SportCategory; size?: number }): React.JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[category].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
