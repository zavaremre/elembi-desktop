import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ArtworkRequest } from '../shared/types'
import type { FactsRow, FactsStore } from './factsStore'
import { AnswerError } from './httperror'
import type { Priority } from './pacedPool'
import { createTitleFacts, factsKey } from './titleFacts'

vi.mock('./i18n', () => ({ t: (key: string) => key }))
vi.mock('./ratelimit', () => ({ isProviderUrl: () => false }))

const DAY = 24 * 3600_000
let clock = 0
let lang = 'tr-TR'
let isEnabled = true
let failure: Error | null = null
let asked: (Record<string, string> | undefined)[] = []
/** The language TMDB says a title was made in. */
let language: string | undefined
/** The titles TMDB has taken down. */
let removed: string[] = []
/** The place each lookup was given, and what it was raised to. */
let places: Priority[] = []
let rows: Map<string, FactsRow>

beforeEach(() => {
  clock = 1_000 * DAY
  lang = 'tr-TR'
  isEnabled = true
  failure = null
  asked = []
  language = 'en'
  removed = []
  places = []
  rows = new Map()
})

const store = (): FactsStore => ({
  load: async () => undefined,
  get: (key) => rows.get(key),
  put: (key, row) => void rows.set(key, row),
  onPut: () => undefined,
  flush: async () => undefined,
  destroy: async () => rows.clear()
})

/**
 * TMDB knows every title but "Unknown", with a poster for each language. Searched in English, a name turns up another
 * film that carries it.
 */
const service = () =>
  createTitleFacts({
    store: store(),
    language: () => lang,
    isEnabled: () => isEnabled,
    now: () => clock,
    asker: (priority) => {
      const index = places.push(priority) - 1
      return { run: (task) => task(), raise: (wanted) => void (places[index] = wanted) }
    },
    ask: async <T,>(path: string, params?: Record<string, string>): Promise<T> => {
      asked.push(params)
      await Promise.resolve()
      if (failure) throw failure
      const poster_path = `/${params?.language}.jpg`
      const query = params?.query
      if (!query) {
        if (removed.includes(path)) throw new AnswerError('gone', 404)
        return { id: Number(path.split('/').at(-1)), poster_path, original_language: language, genres: [{ id: 10759 }, { id: 18 }] } as T
      }
      const id = params.language === 'en-US' ? 6 : 5
      return { results: query === 'unknown' ? [] : [{ id, name: query, poster_path, original_language: language, genre_ids: [10759, 18] }] } as T
    }
  })

const request = (name: string, kind: ArtworkRequest['kind'] = 'vod', key = `${kind}-1`): ArtworkRequest => ({ key, name, kind })

describe('factsKey', () => {
  it('is one for the copies of a title, and another for its remake and for a series of its name', () => {
    const key = factsKey({ name: 'Silver Harbour (2010)', kind: 'vod' })
    expect(factsKey({ name: 'Silver Harbour (2010) 4K [TR]', kind: 'vod' })).toBe(key)
    expect(factsKey({ name: 'Silver Harbour (2020)', kind: 'vod' })).not.toBe(key)
    expect(factsKey({ name: 'Silver Harbour (2010)', kind: 'series' })).not.toBe(key)
  })
})

describe('createTitleFacts', () => {
  it('asks once for a title and its copies, and answers from then on without asking', async () => {
    const facts = service()
    const both = await facts.posters([request('Silver Harbour', 'vod', 'vod-1'), request('Silver Harbour 4K', 'vod', 'vod-2')])
    expect(both).toEqual({ 'vod-1': '/tr-TR.jpg', 'vod-2': '/tr-TR.jpg' })
    await facts.posters([request('Silver Harbour')])
    expect(asked).toHaveLength(1)
    expect(places[0]).toBe('screen')
  })

  it('joins a lookup already under way and moves it forward for the page on screen', async () => {
    const facts = service()
    const rowsAsk = facts.titleFacts([request('Silver Harbour')])
    await Promise.resolve()
    expect(places).toEqual(['rows'])
    await Promise.all([rowsAsk, facts.posters([request('Silver Harbour')])])
    expect(places).toEqual(['screen'])
    expect(asked).toHaveLength(1)
  })

  it('gives Home the movie genres of a series, and keeps TMDB\'s own', async () => {
    const answer = await service().titleFacts([request('Silver Harbour', 'series')])
    expect(answer['series-1'].genres).toEqual([28, 12, 18])
    expect(rows.get(factsKey(request('Silver Harbour', 'series')))?.genres).toEqual([10759, 18])
  })

  it('keeps the language a title was made in, and says when TMDB gives none', async () => {
    const facts = service()
    language = 'tr'
    await facts.posters([request('Silver Harbour')])
    language = undefined
    await facts.posters([request('Quiet Harbour')])
    expect(rows.get(factsKey(request('Silver Harbour')))?.originalLanguage).toBe('tr')
    expect(rows.get(factsKey(request('Quiet Harbour')))?.originalLanguage).toBe('')
  })

  it('keeps a poster for each language, and the budget with them', async () => {
    const facts = service()
    await facts.posters([request('Silver Harbour')])
    const key = factsKey(request('Silver Harbour'))
    const kept = rows.get(key)
    if (kept) rows.set(key, { ...kept, budget: 900 })
    lang = 'en-US'
    expect(await facts.posters([request('Silver Harbour')])).toEqual({ 'vod-1': '/en-US.jpg' })
    expect(rows.get(key)).toMatchObject({ tmdbId: 5, posters: { tr: '/tr-TR.jpg', en: '/en-US.jpg' }, budget: 900 })
    lang = 'tr-TR'
    await facts.posters([request('Silver Harbour')])
    expect(asked).toHaveLength(2)
  })

  it('searches a known title by its name again only when TMDB no longer has it', async () => {
    const facts = service()
    await facts.posters([request('Silver Harbour')])
    lang = 'en-US'
    removed = ['/movie/5']
    expect(await facts.posters([request('Silver Harbour')])).toEqual({ 'vod-1': '/en-US.jpg' })
    expect(rows.get(factsKey(request('Silver Harbour')))?.tmdbId).toBe(6)
  })

  it('asks again for a poster after a month, and for an unknown title after a week', async () => {
    const facts = service()
    await facts.posters([request('Silver Harbour'), request('Unknown', 'vod', 'vod-2')])
    clock += 8 * DAY
    await facts.posters([request('Silver Harbour'), request('Unknown', 'vod', 'vod-2')])
    expect(asked).toHaveLength(3)
    clock += 23 * DAY
    await facts.posters([request('Silver Harbour')])
    expect(asked).toHaveLength(4)
  })

  it('does not keep a failure as an unknown title, and shows the poster it had', async () => {
    const facts = service()
    failure = new Error('offline')
    expect(await facts.posters([request('Silver Harbour')])).toEqual({ 'vod-1': null })
    expect(rows.size).toBe(0)
    failure = null
    await facts.posters([request('Silver Harbour')])
    clock += 31 * DAY
    failure = new Error('offline')
    expect(await facts.posters([request('Silver Harbour')])).toEqual({ 'vod-1': '/tr-TR.jpg' })
  })

  it('tells its caller of a failure, but takes a question TMDB refuses for good as an unknown title', async () => {
    const facts = service()
    failure = new AnswerError('too many', 429)
    await expect(facts.look(request('Silver Harbour'), 'background')).rejects.toThrow('too many')
    failure = new AnswerError('not a question', 422)
    expect((await facts.look(request('Silver Harbour'), 'background')).tmdbId).toBeNull()
  })

  it('asks nothing without a TMDB key', async () => {
    isEnabled = false
    expect(await service().posters([request('Silver Harbour')])).toEqual({ 'vod-1': null })
    expect(asked).toHaveLength(0)
  })
})
