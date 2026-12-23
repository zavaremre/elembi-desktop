import { PlayGlyph } from './PlayGlyph'

interface PlayPillProps {
  label: string
  onPlay: () => void
}

/** The page's one white button. */
export function PlayPill({ label, onPlay }: PlayPillProps): React.JSX.Element {
  return (
    <button type="button" onClick={onPlay} className="btn-primary text-14 font-bold">
      <PlayGlyph />
      {label}
    </button>
  )
}
