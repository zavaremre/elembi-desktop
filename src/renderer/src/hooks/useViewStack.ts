import { useCallback, useState } from 'react'
import type { Section } from '@/components/AppHeader'
import type { SettingsPageId } from '@/components/settings/SettingsPage'
import type { CollectionId } from './useCollectionLists'
import type { DetailRef } from './useTmdbDetail'
import type { DiscoverFilters, VodItem } from '@shared/types'

export interface View {
  section: Section
  collection: CollectionId | null
  detailRef: DetailRef | null
  /** A series in the provider catalogue, shown with its own season list. */
  providerSeries: VodItem | null
  /** A film in the provider catalogue, shown before anything plays. */
  providerMovie: VodItem | null
  /** Set when a page was opened for a platform: its categories and its name. */
  providerScope: { name: string; categories: string[] } | null
  filters: DiscoverFilters
  /** Someone's own page, opened from a cast list or a search. */
  person: { id: number; name: string } | null
  /** The page open inside Settings; null for Settings itself. */
  settingsPage: SettingsPageId | null
}

/** One showing of a page: which one it is, and how far down it should stand. */
export interface Visit {
  /** Changes with every step forward or back, so a page opened again counts as a new showing. */
  id: number
  /** 0 for a page just opened; going back, where the page was left. */
  scroll: number
}

export interface ViewStack {
  view: View
  visit: Visit
  canGoBack: boolean
  /** Pushes the current view, left at `leftAt` px down its page, and applies the patch. */
  go: (patch: Partial<View>, leftAt?: number) => void
  back: () => void
  /** Puts another page in this one's place: Back from it goes to where this one was opened from. */
  swap: (patch: Partial<View>) => void
  /** In-place update that is not a navigation step, e.g. changing a filter. */
  replace: (patch: Partial<View>) => void
}

interface Step {
  view: View
  scroll: number
}

interface StackState {
  view: View
  past: Step[]
  visit: Visit
}

const HISTORY_LIMIT = 24

/** Navigation history for the whole app, so one back control serves every page. */
export function useViewStack(initial: View): ViewStack {
  /* One state, changed from what it was, so two steps taken in one click both count. */
  const [state, setState] = useState<StackState>({ view: initial, past: [], visit: { id: 0, scroll: 0 } })

  const go = useCallback((patch: Partial<View>, leftAt = 0): void => {
    setState(({ view, past, visit }) => ({
      view: { ...view, ...patch },
      past: [...past, { view, scroll: leftAt }].slice(-HISTORY_LIMIT),
      visit: { id: visit.id + 1, scroll: 0 }
    }))
  }, [])

  const back = useCallback((): void => {
    setState((current) => {
      const last = current.past.at(-1)
      if (!last) return current
      return { view: last.view, past: current.past.slice(0, -1), visit: { id: current.visit.id + 1, scroll: last.scroll } }
    })
  }, [])

  const swap = useCallback((patch: Partial<View>): void => {
    setState(({ view, past, visit }) => ({ view: { ...view, ...patch }, past, visit: { id: visit.id + 1, scroll: 0 } }))
  }, [])

  const replace = useCallback((patch: Partial<View>): void => {
    setState((current) => ({ ...current, view: { ...current.view, ...patch } }))
  }, [])

  return { view: state.view, visit: state.visit, canGoBack: state.past.length > 0, go, back, swap, replace }
}
