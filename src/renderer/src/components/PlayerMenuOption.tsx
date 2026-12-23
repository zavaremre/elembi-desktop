import { CheckGlyph } from './title/CheckGlyph'

interface PlayerMenuOptionProps {
  label: string
  isChosen: boolean
  onClick: () => void
}

/** One of several choices in a player menu; the check stands in its own column so that the names line up. */
export function PlayerMenuOption({ label, isChosen, onClick }: PlayerMenuOptionProps): React.JSX.Element {
  return (
    <button type="button" role="radio" aria-checked={isChosen} className="player-option" onClick={onClick}>
      <span className="size-4 flex-none">{isChosen && <CheckGlyph />}</span>
      <span className="min-w-0 truncate">{label}</span>
    </button>
  )
}
