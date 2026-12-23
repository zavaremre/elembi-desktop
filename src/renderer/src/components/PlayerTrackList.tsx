import { useId, useLayoutEffect, useRef } from 'react'
import { keepInView } from '@/lib/keepInView'

interface PlayerTrackListProps {
  label: string
  /** What choosing another one does to the picture. */
  note?: string
  children: React.ReactNode
}

/** The languages a menu has to choose from. A file can carry thirty, so they scroll by themselves and the settings under them stay in reach. */
export function PlayerTrackList({ label, note, children }: PlayerTrackListProps): React.JSX.Element {
  const headId = useId()
  const listRef = useRef<HTMLDivElement>(null)

  /* Opens at the language that plays, wherever in the list it stands. */
  useLayoutEffect(() => {
    const list = listRef.current
    const chosen = list?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (list && chosen) keepInView(list, chosen, 'centre')
  }, [])

  return (
    <>
      <h3 id={headId} className="player-menu-head">
        {label}
      </h3>
      <div ref={listRef} className="player-menu-tracks">
        <div role="radiogroup" aria-labelledby={headId}>
          {children}
        </div>
        {note && <p className="player-menu-note">{note}</p>}
      </div>
    </>
  )
}
