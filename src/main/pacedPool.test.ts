import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPacedPool } from './pacedPool'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createPacedPool', () => {
  it('starts no two tasks closer than the spacing', async () => {
    const pool = createPacedPool({ concurrency: 6, spacingMs: 30 })
    const starts: number[] = []
    const begun = Date.now()
    for (let index = 0; index < 4; index += 1) {
      void pool.run(async () => void starts.push(Date.now() - begun), 'background')
    }
    await vi.advanceTimersByTimeAsync(200)
    expect(starts).toEqual([0, 30, 60, 90])
  })

  it('never runs more than its number at once', async () => {
    const pool = createPacedPool({ concurrency: 2, spacingMs: 1 })
    let running = 0
    let most = 0
    const task = async (): Promise<void> => {
      running += 1
      most = Math.max(most, running)
      await new Promise((resolve) => setTimeout(resolve, 50))
      running -= 1
    }
    const all = Promise.all(Array.from({ length: 7 }, () => pool.run(task, 'viewer')))
    await vi.advanceTimersByTimeAsync(1000)
    await all
    expect(most).toBe(2)
  })

  it('lets what the viewer looks at go before the background', async () => {
    const pool = createPacedPool({ concurrency: 1, spacingMs: 10 })
    const order: string[] = []
    const note = (name: string) => async () => void order.push(name)
    void pool.run(note('background 1'), 'background')
    void pool.run(note('background 2'), 'background')
    void pool.run(note('viewer'), 'viewer')
    await vi.advanceTimersByTimeAsync(100)
    expect(order).toEqual(['background 1', 'viewer', 'background 2'])
  })

  it('hands a failure to its own caller and goes on', async () => {
    const pool = createPacedPool({ concurrency: 1, spacingMs: 1 })
    const failed = pool.run(async () => Promise.reject(new Error('refused')), 'viewer').catch((error: Error) => error.message)
    const next = pool.run(async () => 'answer', 'viewer')
    await vi.advanceTimersByTimeAsync(20)
    expect(await failed).toBe('refused')
    expect(await next).toBe('answer')
  })
})
