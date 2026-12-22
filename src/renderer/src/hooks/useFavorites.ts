import { useCallback, useEffect, useMemo, useState } from 'react'
import { favoriteRow, isFavorite, oneRowPerTitle, rowsOf, savedKeys, type FavoriteDraft, type FavoriteTitle } from '@/lib/favoriteTitles'
import type { TitleGroups } from '@/lib/titleGroups'
import type { Favorite, FavoritesChange } from '@shared/types'

export interface Favorites {
  /** One row per title, newest first. */
  rows: Favorite[]
  /** Whether the title has a heart, given here or anywhere else it is shown. */
  has: (title: FavoriteTitle) => boolean
  toggle: (draft: FavoriteDraft) => void
}

interface StoredFavorites extends Omit<Favorites, 'toggle'> {
  /** Says what the click did, and how to take it back. */
  toggle: (draft: FavoriteDraft) => { isSaved: boolean; undo: () => void }
}

const applied = (rows: Favorite[], { remove, add }: FavoritesChange): Favorite[] =>
  [...rows.filter((row) => !remove.includes(row.key)), ...add].sort((a, b) => b.added - a.added)

/**
 * The viewer's own shelf, kept in the main process so it survives a restart.
 *
 * A title is saved under the number of the place it was saved from, TMDB's or one of the provider's entries, and
 * [groups] tells which of those are one title. The rows are kept as they were saved, never joined on disk: what is
 * one title is learnt while TMDB answers, and can be put right later.
 *
 * Toggling updates the list before the write is acknowledged: the heart is a
 * direct response to a click, and a round trip through IPC is long enough to
 * feel like the click missed. The answer replaces the guess when it lands.
 */
export function useFavorites(groups: TitleGroups): StoredFavorites {
  const [saved, setSaved] = useState<Favorite[]>([])

  useEffect(() => {
    let alive = true
    window.elembi.store
      .favorites()
      .then((list) => alive && setSaved(list ?? []))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])

  const change = useCallback((next: FavoritesChange): void => {
    setSaved((current) => applied(current, next))
    window.elembi.store
      .changeFavorites(next)
      .then((list) => setSaved(list ?? []))
      .catch(() => undefined)
  }, [])

  const toggle = (draft: FavoriteDraft): ReturnType<StoredFavorites['toggle']> => {
    const given = rowsOf(draft, saved, groups)
    const next: FavoritesChange =
      given.length > 0 ? { remove: given.map((row) => row.key), add: [] } : { remove: [], add: [favoriteRow(draft, groups, Date.now())] }
    change(next)
    return {
      isSaved: given.length === 0,
      undo: () => change({ remove: next.add.map((row) => row.key), add: given })
    }
  }

  const keys = useMemo(() => new Set(saved.flatMap((row) => savedKeys(row, groups))), [saved, groups])
  const rows = useMemo(() => oneRowPerTitle(saved, groups), [saved, groups])

  return { rows, has: (title) => keys.size > 0 && isFavorite(title, keys, groups), toggle }
}
