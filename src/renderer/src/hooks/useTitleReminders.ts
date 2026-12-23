import { createContext, useContext } from 'react'
import type { TitleReminder, VodItem } from '@shared/types'

/** The bells of films and series. A match's or a programme's own time is known, so theirs is useReminders. */
export interface TitleReminders {
  /** The reminder set for this title, on whichever of its copies it was set. */
  of: (item: VodItem) => TitleReminder | null
  /** Opens the question of when; the time is picked, changed or taken off there. */
  ask: (item: VodItem, shown: { title: string; image: string | null }) => void
}

export const TitleRemindersContext = createContext<TitleReminders>({ of: () => null, ask: () => undefined })

export function useTitleReminders(): TitleReminders {
  return useContext(TitleRemindersContext)
}
