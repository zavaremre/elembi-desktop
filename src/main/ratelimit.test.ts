import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./config', () => ({ config: () => ({ XTREAM_MAX_PER_MINUTE: '60', XTREAM_HOST: 'http://panel.example:8080' }) }))

/* A request that takes `ms` to answer, recording when it left and when it came back. */
const request = (log: { start: number; end: number }[], ms: number) => async (): Promise<void> => {
  const start = Date.now()
  await new Promise((resolve) => setTimeout(resolve, ms))
  log.push({ start, end: Date.now() })
}

describe('withProvider', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetModules()
  })
  afterEach(() => vi.useRealTimers())

  it('lets requests leave at least 300 ms apart, never in the same instant', async () => {
    const { withProvider } = await import('./ratelimit')
    const log: { start: number; end: number }[] = []
    const all = Array.from({ length: 7 }, () => withProvider(request(log, 5)))
    await vi.advanceTimersByTimeAsync(10_000)
    await Promise.all(all)
    expect(log).toHaveLength(7)
    for (let i = 1; i < log.length; i++) expect(log[i].start - log[i - 1].start).toBeGreaterThanOrEqual(300)
  })

  it('never has two requests out at once, however long one takes', async () => {
    const { withProvider } = await import('./ratelimit')
    const log: { start: number; end: number }[] = []
    const all = [withProvider(request(log, 4_000)), withProvider(request(log, 50)), withProvider(request(log, 50))]
    await vi.advanceTimersByTimeAsync(20_000)
    await Promise.all(all)
    for (let i = 1; i < log.length; i++) expect(log[i].start).toBeGreaterThanOrEqual(log[i - 1].end)
  })

  it('frees the panel when a request fails', async () => {
    const { withProvider } = await import('./ratelimit')
    const failed = withProvider(async () => {
      throw new Error('reset')
    })
    await expect(failed).rejects.toThrow('reset')
    const next = withProvider(async () => 'answered')
    await vi.advanceTimersByTimeAsync(1_000)
    await expect(next).resolves.toBe('answered')
  })

  it('serves the viewer before background work waiting in the queue', async () => {
    const { withProvider } = await import('./ratelimit')
    const order: string[] = []
    const first = withProvider(async () => undefined)
    const background = withProvider(async () => void order.push('background'), true)
    const viewer = withProvider(async () => void order.push('viewer'))
    await vi.advanceTimersByTimeAsync(5_000)
    await Promise.all([first, background, viewer])
    expect(order[0]).toBe('viewer')
  })

  it('knows the panel by its host', async () => {
    const { isProviderUrl } = await import('./ratelimit')
    expect(isProviderUrl('http://panel.example:8080/player_api.php')).toBe(true)
    expect(isProviderUrl('https://api.themoviedb.org/3/movie/1')).toBe(false)
  })
})
