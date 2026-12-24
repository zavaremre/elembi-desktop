import { afterEach, describe, expect, it, vi } from 'vitest'
import { createCatalogueFactsStore, type CatalogueFactsSource } from './catalogueFacts'
import type { CatalogueFact, CatalogueFactsUpdate } from '@shared/types'

const fact = (genres: number[] | null): CatalogueFact => ({ tmdbId: null, genres, year: null, budget: null, originalLanguage: null })

function fakeSource(answer: () => Promise<CatalogueFactsUpdate>) {
  const listeners = new Set<(update: CatalogueFactsUpdate) => void>()
  const catalogue = vi.fn(answer)
  const source: CatalogueFactsSource = {
    catalogue,
    onChanged: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
  return { source, catalogue, listeners, push: (update: CatalogueFactsUpdate) => listeners.forEach((listener) => listener(update)) }
}

const FULL: CatalogueFactsUpdate = { isFull: true, facts: { 'vod-1': fact([18]), 'vod-2': fact(null) }, state: 'active' }

describe('createCatalogueFactsStore', () => {
  afterEach(() => vi.restoreAllMocks())

  it('asks once, when the first page wants it', async () => {
    const main = fakeSource(async () => FULL)
    const store = createCatalogueFactsStore(() => main.source)
    expect(main.catalogue).not.toHaveBeenCalled()
    expect(store.get().state).toBe('loading')
    const listener = vi.fn()
    const leave = store.subscribe(listener)
    await vi.waitFor(() => expect(store.get().state).toBe('active'))
    expect(store.get().facts.get('vod-1')?.genres).toEqual([18])
    expect(listener).toHaveBeenCalledTimes(1)
    leave()
    store.subscribe(vi.fn())
    expect(main.catalogue).toHaveBeenCalledTimes(1)
  })

  it('adds what is found later in a new map, so that a page sees the change', async () => {
    const main = fakeSource(async () => FULL)
    const store = createCatalogueFactsStore(() => main.source)
    store.subscribe(vi.fn())
    await vi.waitFor(() => expect(store.get().state).toBe('active'))
    const before = store.get().facts
    main.push({ isFull: false, facts: { 'vod-2': fact([35]) }, state: 'paused' })
    expect(store.get().facts).not.toBe(before)
    expect(store.get().facts.get('vod-1')?.genres).toEqual([18])
    expect(store.get().facts.get('vod-2')?.genres).toEqual([35])
    expect(store.get().state).toBe('paused')
  })

  it('drops a title that has left the panel when the whole list comes again', async () => {
    const main = fakeSource(async () => FULL)
    const store = createCatalogueFactsStore(() => main.source)
    store.subscribe(vi.fn())
    await vi.waitFor(() => expect(store.get().state).toBe('active'))
    main.push({ isFull: true, facts: { 'vod-2': fact(null) }, state: 'active' })
    expect([...store.get().facts.keys()]).toEqual(['vod-2'])
  })

  it('asks again with the next page when the first answer failed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const main = fakeSource(async () => FULL)
    main.catalogue.mockRejectedValueOnce(new Error('no answer'))
    const store = createCatalogueFactsStore(() => main.source)
    store.subscribe(vi.fn())
    await vi.waitFor(() => expect(main.listeners.size).toBe(0))
    store.subscribe(vi.fn())
    await vi.waitFor(() => expect(store.get().state).toBe('active'))
    expect(main.catalogue).toHaveBeenCalledTimes(2)
    expect(main.listeners.size).toBe(1)
  })
})
