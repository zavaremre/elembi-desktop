import { catalogueKey } from '../shared/catalogueKey'
import { splitTitleYear } from '../shared/title'
import type { CatalogueFact, CatalogueFactsUpdate, VodItem } from '../shared/types'
import { createBackgroundJob } from './backgroundJob'
import type { FactsRow, FactsStore } from './factsStore'
import { factsKey, isFilmKey, type LookupRequest } from './titleFacts'

/** The first page and Home's rows load before the filler begins. */
const START_DELAY_MS = 5000
/** Changed titles go to the window together, this often: its lists are counted and sorted again each time. */
const PUSH_DELAY_MS = 3000
/** Names read before the app gets a turn: a catalogue of tens of thousands takes a noticeable part of a second. */
const READ_AT_ONCE = 500
/** A title TMDB did not know is asked for again after this long; a known one never is, its genres do not change. */
const MISS_AGAIN_MS = 30 * 24 * 3600_000

/** One title of the catalogue, read once from the provider's name. */
interface Entry extends LookupRequest {
  id: string
  /** What its facts are kept under. */
  key: string
  /** The year in the provider's name. */
  year: number | null
  added: number
}

/** A film whose budget is not known yet, with every key it is kept under ("Film" and "Film (2010)" are one film). */
interface BudgetWork {
  tmdbId: number
  popularity: number
  keys: string[]
}

export interface CatalogueFacts {
  /** Takes the catalogue's films or series as they were just read, and looks up what is not known yet. */
  offer: (kind: VodItem['kind'], items: VodItem[]) => void
  /** Everything known so far; what is found later is sent on its own. */
  snapshot: () => Promise<CatalogueFactsUpdate>
  /** Begins asking for the films' budgets: one request a film, so only once somebody orders by them. */
  wantBudgets: () => void
  /** Lets go of both lists, which ends the lookups after the ones already asked. */
  stop: () => void
}

/**
 * Fills in what TMDB knows about the whole catalogue, so that the Films and Series pages can list it by genre and year:
 * newest titles first, only what is missing, over as many runs of the app as it takes. It asks TMDB alone (the panel's
 * lists are the ones already read for the page) and never names an adult title to it.
 */
export function createCatalogueFacts({
  store,
  look,
  askBudget,
  isEnabled,
  areOriginsTold,
  push,
  now = Date.now
}: {
  store: FactsStore
  /** Asks for one title and keeps the answer in the store. */
  look: (request: LookupRequest) => Promise<FactsRow>
  askBudget: (tmdbId: number) => Promise<number>
  isEnabled: () => boolean
  /** Whether the pages tell domestic titles from foreign ones, and so need the language each was made in. */
  areOriginsTold: () => boolean
  push: (update: CatalogueFactsUpdate) => void
  now?: () => number
}): CatalogueFacts {
  const lists: Record<VodItem['kind'], Entry[]> = { vod: [], series: [] }
  const offered: Partial<Record<VodItem['kind'], VodItem[]>> = {}
  /* Both lists, newest first, and which titles share a key; made again with every offer. */
  let entries: Entry[] = []
  let idsByKey = new Map<string, string[]>()
  let reading: Promise<void> = Promise.resolve()
  let isWatched = false
  let areBudgetsWanted = false
  const changed = new Set<string>()
  let pushTimer: ReturnType<typeof setTimeout> | null = null

  const isMissing = (row: FactsRow | undefined): boolean =>
    !row || (row.tmdbId === null && now() - row.at > MISS_AGAIN_MS)

  /** Kept before the language was: asked for once more, by its number, which is one request. */
  const lacksLanguage = (row: FactsRow | undefined): boolean =>
    Boolean(row) && row?.tmdbId !== null && row?.originalLanguage === undefined

  const pick = (count: number, isWanted: (row: FactsRow | undefined) => boolean): Entry[] => {
    const picked = new Map<string, Entry>()
    for (const entry of entries) {
      if (picked.size === count) break
      if (!picked.has(entry.key) && isWanted(store.get(entry.key))) picked.set(entry.key, entry)
    }
    return [...picked.values()]
  }

  const nextTitles = (count: number): Entry[] => {
    if (!isEnabled()) return []
    const missing = pick(count, isMissing)
    return missing.length > 0 || !areOriginsTold() ? missing : pick(count, lacksLanguage)
  }

  /** The most popular films first: they are what a list by budget opens with. */
  const nextBudgets = (count: number): BudgetWork[] => {
    if (!isEnabled() || !areBudgetsWanted) return []
    const films = new Map<number, BudgetWork>()
    for (const key of idsByKey.keys()) {
      const row = isFilmKey(key) ? store.get(key) : undefined
      if (!row?.tmdbId || row.budget !== undefined) continue
      const film = films.get(row.tmdbId)
      if (film) film.keys.push(key)
      else films.set(row.tmdbId, { tmdbId: row.tmdbId, popularity: row.popularity, keys: [key] })
    }
    return [...films.values()].sort((a, b) => b.popularity - a.popularity).slice(0, count)
  }

  const keepBudget = async ({ tmdbId, keys }: BudgetWork): Promise<void> => {
    const budget = await askBudget(tmdbId)
    for (const key of keys) {
      const row = store.get(key)
      if (row?.tmdbId === tmdbId) store.put(key, { ...row, budget })
    }
  }

  const state = (): CatalogueFactsUpdate['state'] => {
    if (!isEnabled()) return 'off'
    return titles.isPaused() || budgets.isPaused() ? 'paused' : 'active'
  }

  const toFact = ({ kind, key, year }: Entry): CatalogueFact => {
    const row = store.get(key)
    if (!row) return { tmdbId: null, genres: null, year, budget: null, originalLanguage: null }
    return {
      tmdbId: row.tmdbId,
      genres: row.genres,
      year: row.year ?? year,
      budget: kind === 'series' || row.tmdbId === null ? 0 : (row.budget ?? null),
      originalLanguage: row.tmdbId === null ? '' : (row.originalLanguage ?? null)
    }
  }

  const full = (): CatalogueFactsUpdate => ({
    isFull: true,
    facts: Object.fromEntries(entries.map((entry) => [entry.id, toFact(entry)])),
    state: state()
  })

  const pushChanges = (): void => {
    pushTimer = null
    if (!isWatched) return
    const ids = new Set([...changed].flatMap((key) => idsByKey.get(key) ?? []))
    changed.clear()
    const facts = Object.fromEntries(entries.filter(({ id }) => ids.has(id)).map((entry) => [entry.id, toFact(entry)]))
    push({ isFull: false, facts, state: state() })
  }

  const schedulePush = (): void => {
    if (isWatched) pushTimer ??= setTimeout(pushChanges, PUSH_DELAY_MS)
  }

  const titles = createBackgroundJob({
    next: nextTitles,
    run: async (entry: Entry) => {
      await look(entry)
      /* A film matched just now has a budget to ask for too; once for a batch of them. */
      if (areBudgetsWanted) budgets.start(PUSH_DELAY_MS)
    },
    onState: schedulePush
  })
  const budgets = createBackgroundJob({ next: nextBudgets, run: keepBudget, onState: schedulePush })

  /* Covers and Home's rows look titles up too, and what they learn counts here. */
  store.onPut((key) => {
    if (!idsByKey.has(key)) return
    changed.add(key)
    schedulePush()
  })

  const read = async (kind: VodItem['kind'], items: VodItem[]): Promise<void> => {
    await store.load()
    const list: Entry[] = []
    for (const [index, item] of items.entries()) {
      if (index % READ_AT_ONCE === READ_AT_ONCE - 1) await new Promise((resolve) => setImmediate(resolve))
      /* An adult title is never sent to TMDB, and its page is a list of its own. */
      if (item.adult) continue
      const { name, added } = item
      const request = { name, kind, year: splitTitleYear(name).year }
      list.push({ ...request, id: catalogueKey(item), key: factsKey(request), added })
    }
    /* A newer list was read meanwhile. */
    if (offered[kind] !== items) return
    lists[kind] = list
    entries = [...lists.vod, ...lists.series].sort((a, b) => b.added - a.added)
    idsByKey = new Map()
    for (const { key, id } of entries) {
      const ids = idsByKey.get(key)
      if (ids) ids.push(id)
      else idsByKey.set(key, [id])
    }
    if (isWatched) push(full())
    titles.start(START_DELAY_MS)
  }

  return {
    offer: (kind, items) => {
      offered[kind] = items
      reading = reading
        .then(() => read(kind, items))
        .catch((error: unknown) => {
          /* The page still lists everything under "All"; it only has no genres to offer. */
          console.warn('[facts] catalogue not read:', error instanceof Error ? error.message : error)
        })
    },
    snapshot: async () => {
      await reading
      isWatched = true
      changed.clear()
      return full()
    },
    wantBudgets: () => {
      areBudgetsWanted = true
      budgets.start()
    },
    stop: () => {
      /* A list still being read finds itself replaced and is dropped. */
      for (const kind of ['vod', 'series'] as const) {
        offered[kind] = []
        lists[kind] = []
      }
      entries = []
      idsByKey = new Map()
    }
  }
}
