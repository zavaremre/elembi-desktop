import { app } from 'electron'
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { ArtworkRequest, CatalogueFactsUpdate, TitleFacts, VodItem } from '../shared/types'
import { createCatalogueFacts, type CatalogueFacts } from './catalogueFacts'
import { config } from './config'
import { createFactsStore } from './factsStore'
import { isNoSuchThing } from './httperror'
import { createPacedPool, type Priority } from './pacedPool'
import { createTitleFacts, type TitleFactsService } from './titleFacts'
import { filmBudget, type AskTmdb } from './titleLookup'
import { askTmdb } from './tmdb'

/** At once, and at most some 33 a second in all: TMDB asks for no more than about 40. */
const CONCURRENCY = 6
const SPACING_MS = 30

const pool = createPacedPool({ concurrency: CONCURRENCY, spacingMs: SPACING_MS })
const ask =
  (priority: Priority): AskTmdb =>
  (path, params) =>
    pool.run(() => askTmdb(path, params), priority)

const isEnabled = (): boolean => Boolean(config().TMDB_TOKEN || config().TMDB_KEY)

interface Artwork {
  titles: TitleFactsService
  catalogue: CatalogueFacts
}

let artwork: Artwork | null = null
const listeners: ((update: CatalogueFactsUpdate) => void)[] = []

/** Made at the first use, when the profile folder is settled (migrate.ts, --user-data-dir). */
function open(): Artwork {
  if (artwork) return artwork
  const folder = app.getPath('userData')
  /* The file of 0.14.0 and older, one entry for a provider's number and rewritten whole at each lookup. */
  void rm(join(folder, 'artwork.json'), { force: true }).catch(() => undefined)
  const store = createFactsStore(join(folder, 'title-facts.jsonl'))
  const titles = createTitleFacts({ store, ask, language: () => config().TMDB_LANG, isEnabled })
  const catalogue = createCatalogueFacts({
    store,
    look: (request) => titles.look(request, 'background'),
    /* A film TMDB has taken down since has no budget to wait for. */
    askBudget: (tmdbId) =>
      filmBudget(tmdbId, ask('background')).catch((error: unknown) => {
        if (isNoSuchThing(error)) return 0
        throw error
      }),
    isEnabled,
    push: (update) => {
      for (const listener of listeners) listener(update)
    }
  })
  artwork = { titles, catalogue }
  return artwork
}

/**
 * Poster paths for provider entries. The catalogue's own covers are uneven —
 * measured, some are 600x900 and others 320x240 thumbnails that look terrible in
 * a 2:3 frame — so a matched TMDB poster is preferred when one exists.
 */
export const posters = (requests: ArtworkRequest[]): Promise<Record<string, string | null>> => open().titles.posters(requests)

/** The poster and the TMDB movie genres of each entry, for Home's genre rows. */
export const titleFacts = (requests: ArtworkRequest[]): Promise<Record<string, TitleFacts>> => open().titles.titleFacts(requests)

/** Hands the filler a list the page was just given; the list itself goes on unchanged. */
export function offerCatalogue(kind: VodItem['kind'], items: VodItem[]): VodItem[] {
  open().catalogue.offer(kind, items)
  return items
}

export const catalogueFacts = (): Promise<CatalogueFactsUpdate> => open().catalogue.snapshot()

export const wantBudgets = (): void => open().catalogue.wantBudgets()

export function onCatalogueFacts(listener: (update: CatalogueFactsUpdate) => void): void {
  listeners.push(listener)
}
