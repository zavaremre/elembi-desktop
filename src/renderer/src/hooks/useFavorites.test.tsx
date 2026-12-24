// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useFavorites } from './useFavorites'
import { buildTitleGroups } from '@/lib/titleGroups'
import type { Favorite, FavoritesChange, VodItem } from '@shared/types'

const film = (id: number, name: string): VodItem => ({ id, kind: 'vod', name, cover: null, rating: null, group: 'A', country: null, audio: null, added: id })
const FILMS = [film(1, 'Harbour (2019)'), film(2, 'Harbour 4K (2019)')]
const groups = buildTitleGroups(FILMS, new Map([1, 2].map((id) => [`vod-${id}`, { tmdbId: 90, year: 2019, genres: [], budget: null, originalLanguage: null }])))

/* Two hearts for one film, as saved by the version that had one per place. */
const OLD_ROWS: Favorite[] = [
  { key: 'vod:1', kind: 'vod', id: 1, title: 'Harbour (2019)', image: null, added: 20 },
  { key: 'live:7', kind: 'live', id: 7, title: 'Channel', image: null, added: 15 },
  { key: 'tmdb-movie:90', kind: 'tmdb-movie', id: 90, title: 'Harbour', image: null, added: 10 }
]

let stored: Favorite[] = []
const changeFavorites = vi.fn(async ({ remove, add }: FavoritesChange) => {
  stored = [...stored.filter((row) => !remove.includes(row.key)), ...add].sort((a, b) => b.added - a.added)
  return stored
})

const mount = async () => {
  const hook = renderHook(() => useFavorites(groups))
  await waitFor(() => expect(hook.result.current.rows).toHaveLength(stored.length > 0 ? 2 : 0))
  return hook.result
}

beforeEach(() => {
  stored = [...OLD_ROWS]
  changeFavorites.mockClear()
  vi.stubGlobal('elembi', { store: { favorites: async () => stored, changeFavorites } })
})

describe('useFavorites', () => {
  it('lists a title saved twice once, and leaves what is saved as it is', async () => {
    const favorites = await mount()
    expect(favorites.current.rows.map((row) => row.key)).toEqual(['vod:1', 'live:7'])
    expect(changeFavorites).not.toHaveBeenCalled()
    expect(stored).toEqual(OLD_ROWS)
  })

  it('takes the heart off everywhere with one click, and gives every row back on undo', async () => {
    const favorites = await mount()
    const copy = { kind: 'vod', id: 2, title: 'Harbour 4K (2019)', image: null } as const
    expect(favorites.current.has(copy)).toBe(true)

    let undo = (): void => undefined
    await act(async () => {
      const done = favorites.current.toggle(copy)
      expect(done.isSaved).toBe(false)
      undo = done.undo
    })
    expect(favorites.current.has({ kind: 'tmdb-movie', id: 90 })).toBe(false)
    expect(stored.map((row) => row.key)).toEqual(['live:7'])

    await act(async () => undo())
    expect(favorites.current.has(copy)).toBe(true)
    expect(stored).toEqual(OLD_ROWS)
  })

  it('saves one row for a new heart, and undo takes only that one away', async () => {
    stored = []
    const favorites = await mount()
    let undo = (): void => undefined
    await act(async () => {
      const done = favorites.current.toggle({ kind: 'tmdb-movie', id: 90, title: 'Harbour', image: null })
      expect(done.isSaved).toBe(true)
      undo = done.undo
    })
    expect(stored.map((row) => row.key)).toEqual(['tmdb-movie:90'])
    expect(FILMS.every((item) => favorites.current.has(item))).toBe(true)

    await act(async () => undo())
    expect(stored).toEqual([])
    expect(favorites.current.has(FILMS[0])).toBe(false)
  })
})
