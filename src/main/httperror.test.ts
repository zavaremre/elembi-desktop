import { describe, expect, it, vi } from 'vitest'

vi.mock('./i18n', () => ({ t: (key: string, vars?: { where?: string }) => (vars?.where ? `${key}@${vars.where}` : key) }))
vi.mock('./ratelimit', () => ({ isProviderUrl: (url: string) => url.startsWith('http://saved-panel') }))

const { describeFailure, describeStatus } = await import('./httperror')

/* What Node's fetch throws: "fetch failed", with the system's reason on the cause. */
const fetchFailed = (code: string): Error => {
  const cause = Object.assign(new Error(`connect ${code}`), { code })
  return new TypeError('fetch failed', { cause })
}

describe('describeFailure', () => {
  it('names the panel being checked, though its host is not saved yet', () => {
    expect(describeFailure('http://new-panel:8080/player_api.php', fetchFailed('ECONNREFUSED'), true)).toBe(
      'err.net.refused@err.where.provider'
    )
    expect(describeFailure('https://api.themoviedb.org/3/x', fetchFailed('ECONNREFUSED'))).toBe('err.net.refused@err.where.tmdb')
  })

  it('reads the reason off the cause instead of the bare "fetch failed"', () => {
    const at = 'http://saved-panel/player_api.php'
    expect(describeFailure(at, fetchFailed('ECONNRESET'))).toBe('err.net.reset@err.where.provider')
    expect(describeFailure(at, fetchFailed('ENOTFOUND'))).toBe('err.net.dns@err.where.provider')
    expect(describeFailure(at, fetchFailed('UND_ERR_CONNECT_TIMEOUT'))).toBe('err.net.noConnection@err.where.provider')
  })

  it('keeps a request that timed out on our side apart from one that never connected', () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' })
    expect(describeFailure('http://saved-panel/x', abort)).toBe('err.net.timeout@err.where.provider')
  })
})

describe('describeStatus', () => {
  it('reads a refusal from a panel being checked as the panel’s', () => {
    expect(describeStatus('http://new-panel/player_api.php', 403, true)).toBe('err.http.auth (HTTP 403)')
  })
})
