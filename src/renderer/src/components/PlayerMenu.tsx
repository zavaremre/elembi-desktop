import { usePlayerSurface } from '@/hooks/usePlayerSurface'

interface PlayerMenuProps {
  label: string
  children: React.ReactNode
}

/** The glass surface every menu of the player stands on. */
export function PlayerMenu({ label, children }: PlayerMenuProps): React.JSX.Element {
  const surface = usePlayerSurface()

  return (
    <div ref={surface.ref} role="group" aria-label={label} className="player-menu fadein" onKeyDown={surface.onKeyDown}>
      {children}
    </div>
  )
}
