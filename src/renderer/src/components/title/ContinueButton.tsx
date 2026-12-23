import { PlayGlyph } from './PlayGlyph'

interface ContinueButtonProps {
  label: string
  onPlay: () => void
}

/** The white button at the foot of the series' panel. */
export function ContinueButton({ label, onPlay }: ContinueButtonProps): React.JSX.Element {
  return (
    <button type="button" onClick={onPlay} className="title-continue">
      <PlayGlyph />
      <span className="truncate">{label}</span>
    </button>
  )
}
