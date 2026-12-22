import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBackgroundJob } from './backgroundJob'

const MINUTE = 60_000

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** A job over numbers, whose service can be switched off. */
function setUp(total: number) {
  const done = new Set<number>()
  const service = { isDown: false, asked: 0 }
  const onState = vi.fn()
  const job = createBackgroundJob<number>({
    next: (count) =>
      Array.from({ length: total }, (_, index) => index)
        .filter((index) => !done.has(index))
        .slice(0, count),
    run: async (item) => {
      service.asked += 1
      await Promise.resolve()
      if (service.isDown) throw new Error('offline')
      done.add(item)
    },
    onState
  })
  return { job, done, service, onState }
}

describe('createBackgroundJob', () => {
  it('waits for its delay, then works through everything', async () => {
    const { job, done } = setUp(130)
    job.start(5000)
    await vi.advanceTimersByTimeAsync(4999)
    expect(done.size).toBe(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(done.size).toBe(130)
    expect(job.isPaused()).toBe(false)
  })

  it('stops at the first failure instead of failing every item', async () => {
    const { job, service, onState } = setUp(1000)
    service.isDown = true
    job.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(service.asked).toBeLessThanOrEqual(6)
    expect(job.isPaused()).toBe(true)
    expect(onState).toHaveBeenCalledTimes(1)
  })

  it('tries again after longer and longer rests, and goes on from where it stopped', async () => {
    const { job, done, service } = setUp(60)
    service.isDown = true
    job.start()
    await vi.advanceTimersByTimeAsync(0)
    /* A new list offered meanwhile does not cut the rest short. */
    job.start()
    service.asked = 0
    await vi.advanceTimersByTimeAsync(MINUTE - 1)
    expect(service.asked).toBe(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(service.asked).toBeGreaterThan(0)
    service.asked = 0
    await vi.advanceTimersByTimeAsync(4 * MINUTE)
    expect(service.asked).toBe(0)
    service.isDown = false
    await vi.advanceTimersByTimeAsync(MINUTE)
    expect(done.size).toBe(60)
    expect(service.asked).toBe(60)
    expect(job.isPaused()).toBe(false)
  })

  it('starts again for work that came after it finished', async () => {
    const { job, done } = setUp(3)
    job.start()
    await vi.advanceTimersByTimeAsync(0)
    done.delete(1)
    job.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(done.size).toBe(3)
  })
})
