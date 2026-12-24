import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CatalogueFactsUpdate, VodItem } from '../shared/types'
import { createCatalogueFacts } from './catalogueFacts'
import type { FactsRow, FactsStore } from './factsStore'
import { factsKey, type LookupRequest } from './titleFacts'

vi.mock('./i18n', () => ({ t: (key: string) => key }))
vi.mock('./ratelimit', () => ({ isProviderUrl: () => false }))

const DAY = 24 * 3600_000
const MINUTE = 60_000

let rows: Map<string, FactsRow>
let looked: string[]
let budgetsAsked: number[]
let pushed: CatalogueFactsUpdate[]
let service: { isDown: boolean; isEnabled: boolean; areOriginsTold: boolean }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  rows = new Map()
  looked = []
  budgetsAsked = []
  pushed = []
  service = { isDown: false, isEnabled: true, areOriginsTold: true }
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** The number in a test title is its TMDB id and its popularity; "Unknown" is not on TMDB. */
const idIn = (name: string): number | null => (name.startsWith('Unknown') ? null : Number(/\d+/.exec(name)?.[0] ?? 0))

/** One run of the app over the rows kept so far. */
function start(): ReturnType<typeof createCatalogueFacts> {
  const listeners: ((key: string) => void)[] = []
  const store: FactsStore = {
    load: async () => undefined,
    get: (key) => rows.get(key),
    put: (key, row) => {
      rows.set(key, row)
      for (const listener of listeners) listener(key)
    },
    onPut: (listener) => void listeners.push(listener),
    flush: async () => undefined,
    destroy: async () => rows.clear()
  }
  return createCatalogueFacts({
    store,
    look: async (request: LookupRequest) => {
      looked.push(request.name)
      if (service.isDown) throw new Error('offline')
      const tmdbId = idIn(request.name)
      const row: FactsRow = {
        tmdbId,
        genres: tmdbId === null ? [] : [18],
        year: tmdbId === null ? null : 1999,
        popularity: tmdbId ?? 0,
        posters: {},
        ...(tmdbId === null ? {} : { originalLanguage: 'tr' }),
        at: Date.now()
      }
      store.put(factsKey(request), row)
      return row
    },
    askBudget: async (tmdbId) => {
      budgetsAsked.push(tmdbId)
      if (service.isDown) throw new Error('offline')
      return tmdbId * 1000
    },
    isEnabled: () => service.isEnabled,
    areOriginsTold: () => service.areOriginsTold,
    push: (update) => pushed.push(update)
  })
}

const item = (id: number, name: string, more: Partial<VodItem> = {}): VodItem => ({
  id,
  kind: 'vod',
  name,
  cover: null,
  rating: null,
  group: 'Shelf',
  country: null,
  audio: null,
  added: id,
  ...more
})
const letter = (index: number): string => String.fromCharCode(97 + (index % 26)) + String.fromCharCode(97 + Math.floor(index / 26))
const films = (count: number): VodItem[] => Array.from({ length: count }, (_, index) => item(index + 1, `Film ${letter(index)} ${index + 1}`))

/** Lets the names be read, which gives the app a turn now and then, and time pass. */
const pass = async (ms: number): Promise<void> => {
  for (let turn = 0; turn < 5; turn += 1) await new Promise((resolve) => setImmediate(resolve))
  await vi.advanceTimersByTimeAsync(ms)
}

describe('createCatalogueFacts', () => {
  it('looks up every title of the catalogue, the newest first', async () => {
    const facts = start()
    facts.offer('vod', films(100))
    facts.offer('series', [item(500, 'Series 7', { kind: 'series' })])
    await pass(6000)
    expect(looked).toHaveLength(101)
    expect(looked[0]).toBe('Series 7')
    expect(looked[1]).toBe(films(100)[99].name)
  })

  it('never names an adult title to TMDB, nor lists it', async () => {
    const facts = start()
    facts.offer('vod', [item(1, 'Film 1'), item(2, 'Film 2', { adult: true })])
    await pass(6000)
    expect(looked).toEqual(['Film 1'])
    expect(Object.keys((await facts.snapshot()).facts)).toEqual(['vod-1'])
  })

  it('asks once for the copies of a title', async () => {
    const facts = start()
    facts.offer('vod', [item(1, 'Film 1 (1999)'), item(2, 'Film 1 (1999) 4K')])
    await pass(6000)
    expect(looked).toHaveLength(1)
    expect((await facts.snapshot()).facts['vod-1'].genres).toEqual([18])
    expect((await facts.snapshot()).facts['vod-2'].genres).toEqual([18])
  })

  it('stops at a failure, says so, and goes on with what is missing after a rest', async () => {
    const facts = start()
    await facts.snapshot()
    service.isDown = true
    facts.offer('vod', films(100))
    await pass(9000)
    expect(looked.length).toBeLessThanOrEqual(6)
    expect(pushed.at(-1)?.state).toBe('paused')
    service.isDown = false
    looked = []
    await pass(MINUTE + 9000)
    expect(looked).toHaveLength(100)
    expect(pushed.at(-1)?.state).toBe('active')
  })

  it('picks up after a restart where it was, and asks for an unknown title again only after a month', async () => {
    const list = [...films(3), item(9, 'Unknown one')]
    const first = start()
    first.offer('vod', list)
    await pass(6000)
    expect(looked).toHaveLength(4)

    looked = []
    const second = start()
    second.offer('vod', [...list, item(10, 'Film zz 10')])
    await pass(6000)
    expect(looked).toEqual(['Film zz 10'])

    looked = []
    vi.setSystemTime(Date.now() + 31 * DAY)
    const third = start()
    third.offer('vod', list)
    await pass(6000)
    expect(looked).toEqual(['Unknown one'])
  })

  it('asks for nothing more once stopped, and lists nothing', async () => {
    const facts = start()
    facts.offer('vod', films(100))
    await pass(100)
    facts.stop()
    const asked = looked.length
    expect(asked).toBeLessThan(100)
    await pass(MINUTE)
    expect(looked.length).toBeLessThanOrEqual(asked + 6)
    expect(Object.keys((await facts.snapshot()).facts)).toEqual([])
  })

  it('tells what is known, what is unknown and what is still to come apart', async () => {
    const facts = start()
    facts.offer('vod', [item(1, 'Film 1'), item(2, 'Unknown (2004)')])
    const before = await facts.snapshot()
    expect(before).toMatchObject({ isFull: true, state: 'active' })
    expect(before.facts['vod-2']).toEqual({ tmdbId: null, genres: null, year: 2004, budget: null, originalLanguage: null })
    await pass(9000)
    const { facts: after } = await facts.snapshot()
    expect(after['vod-1']).toEqual({ tmdbId: 1, genres: [18], year: 1999, budget: null, originalLanguage: 'tr' })
    expect(after['vod-2']).toEqual({ tmdbId: null, genres: [], year: 2004, budget: 0, originalLanguage: '' })
  })

  it('sends the page only what changed, together', async () => {
    const facts = start()
    facts.offer('vod', films(2))
    await facts.snapshot()
    await pass(9000)
    expect(pushed).toHaveLength(1)
    expect(pushed[0].isFull).toBe(false)
    expect(Object.keys(pushed[0].facts).sort()).toEqual(['vod-1', 'vod-2'])
  })

  it('sends nothing before a page asked', async () => {
    const facts = start()
    facts.offer('vod', films(2))
    await pass(9000)
    expect(pushed).toHaveLength(0)
  })

  it('asks for budgets only once they are wanted: films TMDB knows, the most popular first, once each', async () => {
    const facts = start()
    facts.offer('vod', [item(1, 'Film 3'), item(2, 'Film 8'), item(3, 'Film 8 (1999)'), item(4, 'Unknown')])
    facts.offer('series', [item(5, 'Series 9', { kind: 'series' })])
    await pass(9000)
    expect(budgetsAsked).toEqual([])
    facts.wantBudgets()
    await pass(100)
    expect(budgetsAsked).toEqual([8, 3])
    const { facts: known } = await facts.snapshot()
    expect(known['vod-2'].budget).toBe(8000)
    expect(known['vod-3'].budget).toBe(8000)

    /* A film matched later has its budget asked for too. */
    facts.offer('vod', [item(6, 'Film 5')])
    await pass(12_000)
    expect(budgetsAsked).toEqual([8, 3, 5])
  })

  describe('titles kept before the language they were made in was', () => {
    const old = (id: number): FactsRow => ({ tmdbId: id, genres: [18], year: 1999, popularity: id, posters: {}, at: Date.now() })
    const list = [item(1, 'Unknown one'), item(2, 'Film 2'), item(3, 'Film 3'), item(4, 'Film 4')]
    beforeEach(() => {
      rows.set(factsKey({ name: 'Unknown one', kind: 'vod' }), { ...old(1), tmdbId: null })
      rows.set(factsKey({ name: 'Film 3', kind: 'vod' }), old(3))
      rows.set(factsKey({ name: 'Film 4', kind: 'vod' }), old(4))
    })

    it('have it asked for once, after the titles nothing is known of', async () => {
      const facts = start()
      facts.offer('vod', list)
      expect((await facts.snapshot()).facts['vod-4'].originalLanguage).toBeNull()
      await pass(20_000)
      expect(looked).toEqual(['Film 2', 'Film 4', 'Film 3'])
      expect((await facts.snapshot()).facts['vod-4'].originalLanguage).toBe('tr')

      looked = []
      const next = start()
      next.offer('vod', list)
      await pass(20_000)
      expect(looked).toEqual([])
    })

    it('are left as they are where no page tells domestic from foreign', async () => {
      service.areOriginsTold = false
      const facts = start()
      facts.offer('vod', list)
      await pass(20_000)
      expect(looked).toEqual(['Film 2'])
    })
  })

  it('asks nothing without a TMDB key, and says so', async () => {
    service.isEnabled = false
    const facts = start()
    facts.offer('vod', films(2))
    facts.wantBudgets()
    await pass(9000)
    expect(looked).toEqual([])
    expect(budgetsAsked).toEqual([])
    expect((await facts.snapshot()).state).toBe('off')
  })

  it('takes a renamed or replaced list as it is now', async () => {
    const facts = start()
    facts.offer('vod', films(2))
    facts.offer('vod', [item(7, 'Film 7')])
    expect(Object.keys((await facts.snapshot()).facts)).toEqual(['vod-7'])
  })
})
