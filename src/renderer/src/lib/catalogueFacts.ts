import type { CatalogueFact, CatalogueFactsState, CatalogueFactsUpdate } from '@shared/types'

export type FactsByTitle = ReadonlyMap<string, CatalogueFact>

export interface CatalogueFacts {
  /** By catalogueKey. An adult title is never here: TMDB is not asked about one. */
  facts: FactsByTitle
  /** `loading` until the main process has answered once. */
  state: CatalogueFactsState | 'loading'
}

/** What the main process offers (window.elembi.art), named here so that a test can stand in for it. */
export interface CatalogueFactsSource {
  catalogue: () => Promise<CatalogueFactsUpdate>
  onChanged: (listener: (update: CatalogueFactsUpdate) => void) => () => void
}

export interface CatalogueFactsStore {
  get: () => CatalogueFacts
  subscribe: (listener: () => void) => () => void
}

/**
 * What TMDB is known to say about the catalogue's titles, held once for every page that lists them. Read when the
 * first page asks, then kept up to date by what the main process finds, for as long as the app runs.
 */
export function createCatalogueFactsStore(source: () => CatalogueFactsSource): CatalogueFactsStore {
  let current: CatalogueFacts = { facts: new Map(), state: 'loading' }
  let isAsked = false
  const listeners = new Set<() => void>()

  const take = ({ isFull, facts, state }: CatalogueFactsUpdate): void => {
    const next = isFull ? new Map<string, CatalogueFact>() : new Map(current.facts)
    for (const [key, fact] of Object.entries(facts)) next.set(key, fact)
    current = { facts: next, state }
    for (const listener of listeners) listener()
  }

  const ask = (): void => {
    isAsked = true
    /* Listening first, so that nothing found while the answer is on its way is missed. */
    const stopListening = source().onChanged(take)
    source()
      .catalogue()
      .then(take)
      .catch((error: unknown) => {
        /* The page lists everything without them; the next page to open asks again. */
        console.warn('[facts] not read:', error instanceof Error ? error.message : error)
        stopListening()
        isAsked = false
      })
  }

  return {
    get: () => current,
    subscribe: (listener) => {
      listeners.add(listener)
      if (!isAsked) ask()
      return () => {
        listeners.delete(listener)
      }
    }
  }
}

export const catalogueFactsStore = createCatalogueFactsStore(() => window.elembi.art)
