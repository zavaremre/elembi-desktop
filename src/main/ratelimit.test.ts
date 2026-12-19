import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/* A fresh folder per test: the line's state is kept on disk across restarts. */
let userData = ''
vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./i18n', () => ({ t: (key: string, vars?: { n?: number }) => (vars?.n ? `${key}:${vars.n}` : key) }))
vi.mock('./config', () => ({
  config: () => ({ XTREAM_MAX_PER_MINUTE: '60', XTREAM_HOST: 'http://panel.example:8080', XTREAM_USER: 'demo' }),
  savedAccount: () => 'http://panel.example:8080|demo'
}))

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
    userData = mkdtempSync(join(tmpdir(), 'elembi-line-'))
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

  it('leaves 300 ms after the last answer, not only after the last request left', async () => {
    const { withProvider } = await import('./ratelimit')
    const log: { start: number; end: number }[] = []
    const all = [withProvider(request(log, 250)), withProvider(request(log, 5)), withProvider(request(log, 1_000)), withProvider(request(log, 5))]
    await vi.advanceTimersByTimeAsync(10_000)
    await Promise.all(all)
    expect(log).toHaveLength(4)
    for (let i = 1; i < log.length; i++) expect(log[i].start - log[i - 1].end).toBeGreaterThanOrEqual(300)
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
    const background = withProvider(async () => void order.push('background'), { background: true })
    const viewer = withProvider(async () => void order.push('viewer'))
    await vi.advanceTimersByTimeAsync(5_000)
    await Promise.all([first, background, viewer])
    expect(order[0]).toBe('viewer')
  })

  it('sends nothing more once the password is refused, queued requests included', async () => {
    const { withProvider } = await import('./ratelimit')
    const { ProviderError } = await import('./lineHealth')
    const sent: string[] = []
    const refused = withProvider(async () => {
      sent.push('login')
      throw new ProviderError('refused', 'auth')
    })
    const queued = withProvider(async () => void sent.push('queued'))
    const outcomes = Promise.allSettled([refused, queued])
    await vi.advanceTimersByTimeAsync(5_000)
    const [first, second] = await outcomes
    expect(first.status).toBe('rejected')
    expect(second.status).toBe('rejected')
    await vi.advanceTimersByTimeAsync(60 * 60_000)
    await expect(withProvider(async () => void sent.push('later'))).rejects.toThrow('line.badCredentials')
    expect(sent).toEqual(['login'])
  })

  it('remembers a refused password across a restart', async () => {
    const first = await import('./ratelimit')
    const { ProviderError } = await import('./lineHealth')
    await expect(first.withProvider(async () => Promise.reject(new ProviderError('refused', 'auth')))).rejects.toThrow()
    vi.resetModules()
    const { withProvider } = await import('./ratelimit')
    const work = vi.fn(async () => 'answered')
    await expect(withProvider(work)).rejects.toThrow('line.badCredentials')
    expect(work).not.toHaveBeenCalled()
  })

  it('still lets a new password be checked while the saved one is refused', async () => {
    const { withProvider } = await import('./ratelimit')
    const { ProviderError } = await import('./lineHealth')
    await expect(withProvider(async () => Promise.reject(new ProviderError('refused', 'auth')))).rejects.toThrow()
    const check = withProvider(async () => 'accepted', { checking: true })
    await vi.advanceTimersByTimeAsync(1_000)
    await expect(check).resolves.toBe('accepted')
  })

  it('waits out a block before asking again', async () => {
    const { withProvider } = await import('./ratelimit')
    const { ProviderError, BLOCKED_PAUSE_MS } = await import('./lineHealth')
    await expect(withProvider(async () => Promise.reject(new ProviderError('403', 'blocked')))).rejects.toThrow()
    await expect(withProvider(async () => 'early')).rejects.toThrow('line.blocked:15')
    await vi.advanceTimersByTimeAsync(BLOCKED_PAUSE_MS)
    const later = withProvider(async () => 'answered')
    await vi.advanceTimersByTimeAsync(1_000)
    await expect(later).resolves.toBe('answered')
  })

  it('sends a request cut on a stale kept-alive socket once more, through the gate, without noting a drop', async () => {
    const { withProvider } = await import('./ratelimit')
    const { ProviderError } = await import('./lineHealth')
    const { lineHealth } = await import('./line')
    const starts: number[] = []
    const call = withProvider(async () => {
      starts.push(Date.now())
      if (starts.length === 1) throw new ProviderError('reset', 'connectionReset', true)
      return 'answered'
    })
    await vi.advanceTimersByTimeAsync(2_000)
    await expect(call).resolves.toBe('answered')
    expect(starts).toHaveLength(2)
    expect(starts[1] - starts[0]).toBeGreaterThanOrEqual(300)
    expect(lineHealth()).toEqual({ state: 'ok' })
  })

  it('gives up on stale sockets after one more try and on drops after one more, then reads it as a drop', async () => {
    const { withProvider } = await import('./ratelimit')
    const { ProviderError } = await import('./lineHealth')
    const { lineHealth } = await import('./line')
    const work = vi.fn(async () => Promise.reject(new ProviderError('reset', 'connectionReset', true)))
    const call = withProvider(work)
    const outcome = expect(call).rejects.toThrow('reset')
    await vi.advanceTimersByTimeAsync(2_000)
    await outcome
    /* First try, one for the stale socket, one for the drop on what was then a new connection. */
    expect(work).toHaveBeenCalledTimes(3)
    expect(lineHealth().state).toBe('unreachable')
  })

  it('tries a first reset on a new connection once more and records nothing when that one is answered', async () => {
    const { withProvider } = await import('./ratelimit')
    const { ProviderError } = await import('./lineHealth')
    const { lineHealth } = await import('./line')
    const starts: number[] = []
    const call = withProvider(async () => {
      starts.push(Date.now())
      if (starts.length === 1) throw new ProviderError('reset', 'connectionReset')
      return 'answered'
    })
    await vi.advanceTimersByTimeAsync(1_000)
    await expect(call).resolves.toBe('answered')
    expect(starts).toHaveLength(2)
    expect(starts[1] - starts[0]).toBeGreaterThanOrEqual(300)
    expect(lineHealth()).toEqual({ state: 'ok' })
  })

  it('pauses briefly after two resets in a row, sends nothing more, and holds on the next pair', async () => {
    const { withProvider } = await import('./ratelimit')
    const { ProviderError, UNREACHABLE_PAUSE_MS, BLOCKED_PAUSE_MS } = await import('./lineHealth')
    const { lineHealth } = await import('./line')
    let lastTry = 0
    const work = vi.fn(async () => {
      lastTry = Date.now()
      return Promise.reject(new ProviderError('reset', 'connectionReset'))
    })
    const first = withProvider(work)
    const failed = expect(first).rejects.toThrow('reset')
    await vi.advanceTimersByTimeAsync(1_000)
    await failed
    expect(work).toHaveBeenCalledTimes(2)
    expect(lineHealth()).toEqual({ state: 'unreachable', until: lastTry + UNREACHABLE_PAUSE_MS })
    await expect(withProvider(work)).rejects.toThrow('line.unreachable:2')
    expect(work).toHaveBeenCalledTimes(2)

    /* The one later check, after the short pause: two more resets in a row are the block. */
    await vi.advanceTimersByTimeAsync(UNREACHABLE_PAUSE_MS)
    const again = withProvider(work)
    const outcome = expect(again).rejects.toThrow('reset')
    await vi.advanceTimersByTimeAsync(1_000)
    await outcome
    expect(work).toHaveBeenCalledTimes(4)
    expect(lineHealth()).toEqual({ state: 'blocked', until: lastTry + BLOCKED_PAUSE_MS })
  })

  it('sends the try after a drop before the queue, so a panel that cuts everything gets two requests, not one per caller', async () => {
    const { withProvider } = await import('./ratelimit')
    const { ProviderError } = await import('./lineHealth')
    const { lineHealth } = await import('./line')
    const sent: string[] = []
    const call = (name: string): Promise<unknown> =>
      withProvider(async () => {
        sent.push(name)
        throw new ProviderError('reset', 'connectionReset')
      }).catch((error: unknown) => error)
    /* Login and the catalogue lists queued at launch. */
    const calls = ['login', 'live', 'vod', 'series'].map(call)
    await vi.advanceTimersByTimeAsync(3_000)
    await Promise.all(calls)
    expect(sent).toEqual(['login', 'login'])
    expect(lineHealth().state).toBe('unreachable')
  })

  it('does not hold the line when this computer is offline', async () => {
    const { withProvider } = await import('./ratelimit')
    const { ProviderError } = await import('./lineHealth')
    const { lineHealth } = await import('./line')
    const work = vi.fn(async () => Promise.reject(new ProviderError('offline', 'offline')))
    await expect(withProvider(work)).rejects.toThrow('offline')
    expect(work).toHaveBeenCalledTimes(1)
    expect(lineHealth()).toEqual({ state: 'ok' })
  })

  it('holds a 403 or a 429 for the full block pause at once, without a retry', async () => {
    for (const kind of ['blocked', 'rateLimited'] as const) {
      vi.resetModules()
      userData = mkdtempSync(join(tmpdir(), 'elembi-line-'))
      const { withProvider } = await import('./ratelimit')
      const { ProviderError, BLOCKED_PAUSE_MS } = await import('./lineHealth')
      const { lineHealth } = await import('./line')
      const work = vi.fn(async () => Promise.reject(new ProviderError('refused', kind)))
      await expect(withProvider(work)).rejects.toThrow('refused')
      expect(work).toHaveBeenCalledTimes(1)
      expect(lineHealth()).toEqual({ state: 'blocked', until: Date.now() + BLOCKED_PAUSE_MS })
    }
  })

  it('knows the panel by its host', async () => {
    const { isProviderUrl } = await import('./ratelimit')
    expect(isProviderUrl('http://panel.example:8080/player_api.php')).toBe(true)
    expect(isProviderUrl('https://api.themoviedb.org/3/movie/1')).toBe(false)
  })
})
