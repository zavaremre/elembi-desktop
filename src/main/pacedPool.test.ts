import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPacedPool } from './pacedPool'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createPacedPool', () => {
  it('starts no two tasks closer than the spacing', async () => {
    const filler = createPacedPool({ concurrency: 6, spacingMs: 30 }).asker('background')
    const starts: number[] = []
    const begun = Date.now()
    for (let index = 0; index < 4; index += 1) {
      void filler.run(async () => void starts.push(Date.now() - begun))
    }
    await vi.advanceTimersByTimeAsync(200)
    expect(starts).toEqual([0, 30, 60, 90])
  })

  it('never runs more than its number at once', async () => {
    const page = createPacedPool({ concurrency: 2, spacingMs: 1 }).asker('screen')
    let running = 0
    let most = 0
    const task = async (): Promise<void> => {
      running += 1
      most = Math.max(most, running)
      await new Promise((resolve) => setTimeout(resolve, 50))
      running -= 1
    }
    const all = Promise.all(Array.from({ length: 7 }, () => page.run(task)))
    await vi.advanceTimersByTimeAsync(1000)
    await all
    expect(most).toBe(2)
  })

  it('lets Home\'s rows go before the filler', async () => {
    const pool = createPacedPool({ concurrency: 1, spacingMs: 10 })
    const order: string[] = []
    const note = (name: string) => async () => void order.push(name)
    const filler = pool.asker('background')
    void filler.run(note('filler 1'))
    void filler.run(note('filler 2'))
    void pool.asker('rows').run(note('row'))
    await vi.advanceTimersByTimeAsync(100)
    expect(order).toEqual(['filler 1', 'row', 'filler 2'])
  })

  it('lets a title\'s page go before the hundreds of Home\'s rows', async () => {
    const pool = createPacedPool({ concurrency: 1, spacingMs: 10 })
    const order: string[] = []
    const note = (name: string) => async () => void order.push(name)
    const rows = pool.asker('rows')
    void rows.run(note('row 1'))
    void rows.run(note('row 2'))
    void pool.asker('title').run(note('title'))
    await vi.advanceTimersByTimeAsync(100)
    expect(order).toEqual(['row 1', 'title', 'row 2'])
  })

  it('keeps the page on screen waiting for nobody, and the others make up for it', async () => {
    const pool = createPacedPool({ concurrency: 6, spacingMs: 30 })
    const begun = Date.now()
    const starts: Record<string, number[]> = { rows: [], screen: [] }
    const note = (who: string) => async () => void starts[who].push(Date.now() - begun)
    const rows = pool.asker('rows')
    const page = pool.asker('screen')
    for (let index = 0; index < 3; index += 1) void rows.run(note('rows'))
    for (let index = 0; index < 5; index += 1) void page.run(note('screen'))
    await vi.advanceTimersByTimeAsync(500)
    expect(starts.screen).toEqual([0, 0, 0, 0, 0])
    /* The first row's start and the five of the page are six spacings. */
    expect(starts.rows).toEqual([0, 180, 210])
  })

  it('leaves the page its own share when every other task hangs', async () => {
    const pool = createPacedPool({ concurrency: 2, spacingMs: 1 })
    const filler = pool.asker('background')
    for (let index = 0; index < 5; index += 1) void filler.run(() => new Promise(() => undefined))
    await vi.advanceTimersByTimeAsync(50)
    expect(await pool.asker('screen').run(async () => 'poster')).toBe('poster')
  })

  it('moves what somebody more urgent also wants forward, and never back', async () => {
    const pool = createPacedPool({ concurrency: 1, spacingMs: 10 })
    const order: string[] = []
    const note = (name: string) => async () => void order.push(name)
    const filler = pool.asker('background')
    const shared = pool.asker('background')
    for (let index = 1; index <= 3; index += 1) void filler.run(note(`filler ${index}`))
    void shared.run(note('shared'))
    shared.raise('screen')
    shared.raise('background')
    await vi.advanceTimersByTimeAsync(100)
    expect(order).toEqual(['filler 1', 'shared', 'filler 2', 'filler 3'])
  })

  it('hands a failure to its own caller and goes on', async () => {
    const page = createPacedPool({ concurrency: 1, spacingMs: 1 }).asker('screen')
    const failed = page.run(async () => Promise.reject(new Error('refused'))).catch((error: Error) => error.message)
    const next = page.run(async () => 'answer')
    await vi.advanceTimersByTimeAsync(20)
    expect(await failed).toBe('refused')
    expect(await next).toBe('answer')
  })
})
