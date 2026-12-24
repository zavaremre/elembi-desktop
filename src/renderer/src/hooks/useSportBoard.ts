import { useState } from 'react'
import { boardEntries, type BoardEntry } from '@/lib/sportBoard'
import { featuredEntry, nextEntries, sportCounts, todayReplays, viewEntries, type SportView } from '@/lib/sportPage'
import type { Match, Sport } from '@shared/types'

/** The parts of today that open to all of their games in the page itself. */
export type OpenSection = 'live' | 'upcoming'

interface SportBoard {
  /** Whether the guide has any game at all, replays included. */
  hasEntries: boolean
  /** The game in the large card and the ones beside it: always about now, whatever is chosen under them. */
  featured: BoardEntry | null
  next: BoardEntry[]
  view: SportView
  /** The sport chosen, as long as the view has games of it. */
  sport: Sport | null
  sports: { sport: Sport; count: number; live: number }[]
  /** All of the view's games, of every sport. */
  total: number
  /** The view's games of the chosen sport. */
  shown: BoardEntry[]
  /** Today's replays of the chosen sport, for the line of them under today's games. */
  replays: BoardEntry[]
  open: OpenSection | null
  show: (view: SportView) => void
  /** A second press on the chosen sport goes back to every sport. */
  pick: (sport: Sport | null) => void
  toggle: (section: OpenSection) => void
  /** Every game still to come, of every sport: the rest of today opened, or tomorrow once nothing is left of it. */
  showUpcoming: () => void
}

/** What the Sport page shows of the guide's games, and the viewer's choices on it. */
export function useSportBoard(matches: readonly Match[], now: number): SportBoard {
  const [view, setView] = useState<SportView>('today')
  const [picked, setPicked] = useState<Sport | null>(null)
  const [open, setOpen] = useState<OpenSection | null>(null)

  const entries = boardEntries(matches, now)
  const featured = featuredEntry(entries, now)
  const inView = viewEntries(entries, view, now)
  const sports = sportCounts(inView)
  /* A sport with nothing in the view has no chip, so its choice waits rather than leaving an empty page. */
  const sport = sports.some((item) => item.sport === picked) ? picked : null
  const ofSport = (list: BoardEntry[]): BoardEntry[] => (sport ? list.filter((entry) => entry.sport === sport) : list)

  return {
    hasEntries: entries.length > 0,
    featured,
    next: nextEntries(entries, now, featured),
    view,
    sport,
    sports,
    total: inView.length,
    shown: ofSport(inView),
    replays: ofSport(todayReplays(entries, now)),
    open,
    show: (next) => {
      setView(next)
      setOpen(null)
    },
    pick: (next) => {
      setPicked(next === sport ? null : next)
      setOpen(null)
    },
    toggle: (section) => setOpen((current) => (current === section ? null : section)),
    showUpcoming: () => {
      const isLeftToday = viewEntries(entries, 'today', now).some((entry) => !entry.live)
      setPicked(null)
      setView(isLeftToday ? 'today' : 'tomorrow')
      setOpen(isLeftToday ? 'upcoming' : null)
    }
  }
}
