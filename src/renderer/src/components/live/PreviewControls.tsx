import { useT } from '@/i18n'

interface PreviewControlsProps {
  isMuted: boolean
  onToggleSound: () => void
  onFull: () => void
}

const ICON = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true
} as const

/** Sound and full view, on the preview's lower right corner. */
export function PreviewControls({ isMuted, onToggleSound, onFull }: PreviewControlsProps): React.JSX.Element {
  const t = useT()
  const soundLabel = t(isMuted ? 'player.unmute' : 'player.mute')
  return (
    <div className="preview-controls">
      <button type="button" onClick={onToggleSound} aria-label={soundLabel} title={soundLabel}>
        <svg {...ICON}>
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
          {isMuted ? <path d="m16 9.5 5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />}
        </svg>
      </button>
      <button type="button" onClick={onFull} aria-label={t('player.fullscreen')} title={t('player.fullscreen')}>
        <svg {...ICON}>
          <path d="M15 4h5v5M9 20H4v-5M20 4l-6 6M4 20l6-6" />
        </svg>
      </button>
    </div>
  )
}
