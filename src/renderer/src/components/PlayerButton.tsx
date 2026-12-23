import { PlayerIcon, type PlayerIconName } from './PlayerIcon'

interface PlayerButtonProps {
  label: string
  icon: PlayerIconName
  onClick: () => void
  iconClassName?: string
  /** Set on a button that opens a menu: whether that menu is open. */
  isOpen?: boolean
}

/** One round button of the player. It has no surface at rest, so the picture stays free behind it. */
export function PlayerButton({ label, icon, onClick, iconClassName, isOpen }: PlayerButtonProps): React.JSX.Element {
  return (
    <button
      type="button"
      className="player-button"
      aria-label={label}
      title={label}
      aria-expanded={isOpen}
      // A click must not keep the focus here: Space would then press this button again instead of pausing.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      <PlayerIcon name={icon} className={iconClassName} />
    </button>
  )
}
