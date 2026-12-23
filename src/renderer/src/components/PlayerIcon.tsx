export type PlayerIconName =
  | 'play'
  | 'pause'
  | 'back10'
  | 'forward10'
  | 'sound'
  | 'muted'
  | 'audioTracks'
  | 'subtitles'
  | 'episodes'
  | 'next'
  | 'settings'
  | 'cast'
  | 'pip'
  | 'fullscreen'
  | 'exitFullscreen'
  | 'minimise'
  | 'expand'
  | 'close'
  | 'upload'
  | 'minus'
  | 'plus'
  | 'left'
  | 'right'
  | 'tv'

const GEAR =
  'M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.5a2 2 0 0 1-1 1.8l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.5a2 2 0 0 1 1-1.8l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2z'

const SPEAKER = <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />

const TEN = (
  <text x="12" y="15" fontSize="8" fontWeight="700" textAnchor="middle" fill="currentColor" stroke="none">
    10
  </text>
)

const SHAPES: Record<PlayerIconName, React.JSX.Element> = {
  play: <path d="M8 5v14l11-7z" fill="currentColor" />,
  pause: (
    <g fill="currentColor" stroke="none">
      <rect x="5.5" y="4" width="4.5" height="16" rx="1.4" />
      <rect x="14" y="4" width="4.5" height="16" rx="1.4" />
    </g>
  ),
  back10: (
    <>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5" />
      {TEN}
    </>
  ),
  forward10: (
    <>
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5" />
      {TEN}
    </>
  ),
  sound: (
    <>
      {SPEAKER}
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />
    </>
  ),
  muted: (
    <>
      {SPEAKER}
      <path d="m16 9.5 5 5M21 9.5l-5 5" />
    </>
  ),
  audioTracks: <path d="M4 10v4M8 6.5v11M12 4v16M16 8v8M20 10.5v3" />,
  subtitles: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M7 14.5h4M13.5 14.5H17" />
    </>
  ),
  episodes: (
    <>
      <rect x="3" y="4" width="18" height="11" rx="2.5" />
      <path d="M6 19.5h12" />
    </>
  ),
  next: (
    <>
      <path d="M5 4.5v15l11-7.5z" fill="currentColor" />
      <path d="M19.5 5v14" />
    </>
  ),
  settings: (
    <>
      <path d={GEAR} />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  cast: <path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6M2 12a9 9 0 0 1 8 8M2 16a5 5 0 0 1 4 4M2 20h.01" />,
  pip: (
    <>
      <path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4" />
      <rect x="12" y="13" width="10" height="7" rx="2" />
    </>
  ),
  fullscreen: (
    <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
  ),
  exitFullscreen: (
    <path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3" />
  ),
  minimise: <path d="m6 9 6 6 6-6" />,
  expand: <path d="m6 15 6-6 6 6" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  minus: <path d="M5 12h14" />,
  plus: <path d="M12 5v14M5 12h14" />,
  left: <path d="m15 6-6 6 6 6" />,
  right: <path d="m9 6 6 6-6 6" />,
  tv: (
    <>
      <rect x="2" y="4" width="20" height="13" rx="2" />
      <path d="M8 21h8" />
    </>
  )
}

interface PlayerIconProps {
  name: PlayerIconName
  className?: string
}

/** The player's own icons, drawn with one line weight so that a row of them reads as one set. */
export function PlayerIcon({ name, className = 'size-[22px]' }: PlayerIconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {SHAPES[name]}
    </svg>
  )
}
