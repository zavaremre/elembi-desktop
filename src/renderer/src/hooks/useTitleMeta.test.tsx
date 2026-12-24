// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CatalogueFact, Genre, VodItem } from '@shared/types'

const DRAMA = 18
const TV_KIDS = 10762
const TV_MOVIE = 10770
const GENRES: Genre[] = [
  { id: DRAMA, name: 'Dram', kind: 'movie' },
  { id: TV_MOVIE, name: 'TV film', kind: 'movie' },
  { id: DRAMA, name: 'Drama dizisi', kind: 'tv' },
  { id: TV_KIDS, name: 'Çocuklar', kind: 'tv' }
]

const title = (id: number, patch: Partial<VodItem> = {}): VodItem => ({
  id,
  kind: 'vod',
  name: `Film ${id}`,
  cover: null,
  rating: null,
  group: 'Paket A',
  country: null,
  audio: null,
  added: 0,
  ...patch
})

const FACTS: Record<string, CatalogueFact> = {
  'vod-1': { tmdbId: 1, genres: [TV_MOVIE, DRAMA], year: 1994, budget: null, originalLanguage: null },
  'series-1': { tmdbId: 1, genres: [TV_KIDS], year: null, budget: null, originalLanguage: null },
  'vod-2': { tmdbId: null, genres: null, year: 2003, budget: null, originalLanguage: null }
}

/** The hook on a facts store of its own: the app's is held for as long as it runs. */
async function lineFor(): Promise<(item: VodItem) => string | null> {
  vi.stubGlobal('elembi', {
    art: { onChanged: () => () => undefined, catalogue: async () => ({ isFull: true, facts: FACTS, state: 'active' }) }
  })
  vi.resetModules()
  const { useTitleMeta } = await import('./useTitleMeta')
  const { result } = renderHook(() => useTitleMeta(GENRES))
  await act(async () => undefined)
  return (item) => result.current(item)
}

describe('useTitleMeta', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('says the year and the first genre anyone browses by', async () => {
    const line = await lineFor()
    expect(line(title(1))).toBe('1994 · Dram')
  })

  it('names a series’ genre from the series’ own list', async () => {
    const line = await lineFor()
    expect(line(title(1, { kind: 'series' }))).toBe('Çocuklar')
  })

  it('says what is known, and never the provider’s category', async () => {
    const line = await lineFor()
    expect(line(title(2))).toBe('2003')
    expect(line(title(3))).toBeNull()
    /* Nothing is looked up for an adult title; the year in its own name is all there is. */
    expect(line(title(4, { name: 'Örnek (2011)', adult: true }))).toBe('2011')
  })
})
