import { app } from 'electron'
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tellsOrigins } from '../shared/origin'
import type { ArtworkRequest, CatalogueFactsUpdate, TitleFacts, VodItem } from '../shared/types'
import { NO_ACCOUNT } from './accountKey'
import { createCatalogueFacts, type CatalogueFacts } from './catalogueFacts'
import { config, savedAccount } from './config'
import { createFactsStore, type FactsStore } from './factsStore'
import { isNoSuchThing } from './httperror'
import { createTitleFacts, type TitleFactsService } from './titleFacts'
import { filmBudget } from './titleLookup'
import { askTmdb } from './tmdb'
import { tmdbPool } from './tmdbPool'

const isEnabled = (): boolean => Boolean(config().TMDB_TOKEN || config().TMDB_KEY)

interface Artwork {
  store: FactsStore
  titles: TitleFactsService
  catalogue: CatalogueFacts
}

let artwork: Artwork | null = null
const listeners: ((update: CatalogueFactsUpdate) => void)[] = []

const factsFile = (): string => join(app.getPath('userData'), 'title-facts.jsonl')
/** The file of 0.14.0 and older, one entry for a provider's number and rewritten whole at each lookup. */
const oldFile = (): string => join(app.getPath('userData'), 'artwork.json')

/** Made at the first use, when the profile folder is settled (migrate.ts, --user-data-dir). */
function open(): Artwork {
  if (artwork) return artwork
  void rm(oldFile(), { force: true }).catch(() => undefined)
  const store = createFactsStore(factsFile())
  const titles = createTitleFacts({
    store,
    asker: tmdbPool.asker,
    ask: askTmdb,
    language: () => config().TMDB_LANG,
    isEnabled
  })
  const catalogue = createCatalogueFacts({
    store,
    look: (request) => titles.look(request, 'background'),
    /* A film TMDB has taken down since has no budget to wait for. */
    askBudget: (tmdbId) =>
      tmdbPool
        .asker('background')
        .run(() => filmBudget(tmdbId, askTmdb))
        .catch((error: unknown) => {
          if (isNoSuchThing(error)) return 0
          throw error
        }),
    isEnabled,
    areOriginsTold: () => tellsOrigins(config().TMDB_LANG),
    push: (update) => {
      for (const listener of listeners) listener(update)
    }
  })
  artwork = { store, titles, catalogue }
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
  /* A list that was still on its way when its subscription was deleted: its titles are not to be written down again. */
  if (savedAccount() !== NO_ACCOUNT) open().catalogue.offer(kind, items)
  return items
}

export const catalogueFacts = (): Promise<CatalogueFactsUpdate> => open().catalogue.snapshot()

export const wantBudgets = (): void => open().catalogue.wantBudgets()

export function onCatalogueFacts(listener: (update: CatalogueFactsUpdate) => void): void {
  listeners.push(listener)
}

/** Deletes what was looked up: the titles it is kept under are the subscription's. The next use starts a new file. */
export async function forgetArtwork(): Promise<void> {
  artwork?.catalogue.stop()
  await artwork?.store.destroy()
  artwork = null
  await Promise.all([factsFile(), oldFile()].map((path) => rm(path, { force: true })))
}
