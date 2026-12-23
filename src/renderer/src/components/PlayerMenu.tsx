import { usePlayerSurface } from '@/hooks/usePlayerSurface'

interface PlayerMenuProps {
  label: string
  isWide?: boolean
  children: React.ReactNode
}

/** The glass surface every menu of the player stands on. */
export function PlayerMenu({ label, isWide = false, children }: PlayerMenuProps): React.JSX.Element {
  const surface = usePlayerSurface()

  return (
    <div
      ref={surface.ref}
      role="group"
      aria-label={label}
      className={`player-menu fadein ${isWide ? 'is-wide' : ''}`}
      onKeyDown={surface.onKeyDown}
    >
      {children}
    </div>
  )
}
