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

  it('knows the panel by its host', async () => {
    const { isProviderUrl } = await import('./ratelimit')
    expect(isProviderUrl('http://panel.example:8080/player_api.php')).toBe(true)
    expect(isProviderUrl('https://api.themoviedb.org/3/movie/1')).toBe(false)
  })
})
