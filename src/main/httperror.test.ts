import { describe, expect, it, vi } from 'vitest'

vi.mock('./i18n', () => ({ t: (key: string, vars?: { where?: string }) => (vars?.where ? `${key}@${vars.where}` : key) }))
vi.mock('./ratelimit', () => ({ isProviderUrl: (url: string) => url.startsWith('http://saved-panel') }))

const { describeFailure, describeStatus, isRefusedAnswer, networkKind, statusKind } = await import('./httperror')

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
    expect(describeStatus('http://new-panel/player_api.php', 401, true)).toBe('err.http.auth (HTTP 401)')
  })

  it('calls only TMDB’s own refusal a TMDB problem', () => {
    expect(describeStatus('https://api.themoviedb.org/3/movie/1', 401)).toBe('err.http.tmdbKey (HTTP 401)')
    expect(describeStatus('https://sports-feed.example.workers.dev/day/2026-12-17', 401)).toBe('err.http.serviceRefused (HTTP 401)')
    expect(describeFailure('https://sports-feed.example.workers.dev/x', fetchFailed('ECONNREFUSED'))).toBe(
      'err.net.refused@err.where.service'
    )
    expect(describeStatus('https://notthemoviedb.org/3/x', 401)).toBe('err.http.serviceRefused (HTTP 401)')
  })

  it('names a 403 as the firewall’s block, not a wrong password', () => {
    expect(describeStatus('http://saved-panel/player_api.php', 403)).toBe('err.http.blocked (HTTP 403)')
  })
})

describe('failure kinds', () => {
  it('takes a 404 for a gone line only from the account check', () => {
    expect(statusKind(404, true)).toBe('unknownLine')
    expect(statusKind(404, false)).toBe('other')
    expect(statusKind(401, false)).toBe('auth')
    expect(statusKind(403, false)).toBe('blocked')
    expect(statusKind(500, true)).toBe('other')
  })

  it('tells a dropped connection from one that never came up', () => {
    expect(networkKind(fetchFailed('ECONNRESET'))).toBe('connectionReset')
    expect(networkKind(fetchFailed('ECONNREFUSED'))).toBe('connectionRefused')
    expect(networkKind(fetchFailed('ENOTFOUND'))).toBe('dns')
    expect(networkKind(fetchFailed('UND_ERR_CONNECT_TIMEOUT'))).toBe('unreachable')
  })
})

describe('isRefusedAnswer', () => {
  const panel = 'http://saved-panel:8080/player_api.php?username=u&password=p'
  const refused = { user_info: { auth: 0 } }

  it('reads a catalogue or title action answered with auth 0 as a refused password', () => {
    for (const action of ['get_live_categories', 'get_live_streams', 'get_vod_streams', 'get_series_info', 'get_vod_info']) {
      expect(isRefusedAnswer(`${panel}&action=${action}`, refused)).toBe(true)
    }
    expect(isRefusedAnswer(`${panel}&action=get_series`, { user_info: { auth: '0' } })).toBe(true)
  })

  it('leaves the bare login call to the code that reads it', () => {
    expect(isRefusedAnswer(panel, refused)).toBe(false)
  })

  it('lets real answers through', () => {
    const live = `${panel}&action=get_live_streams`
    expect(isRefusedAnswer(live, [])).toBe(false)
    expect(isRefusedAnswer(live, [{ stream_id: 1 }])).toBe(false)
    expect(isRefusedAnswer(live, { user_info: { auth: 1 } })).toBe(false)
    expect(isRefusedAnswer(live, { info: {}, episodes: {} })).toBe(false)
    expect(isRefusedAnswer(live, null)).toBe(false)
    expect(isRefusedAnswer('https://api.themoviedb.org/3/movie/1?action=x', refused)).toBe(false)
    expect(isRefusedAnswer('not a url', refused)).toBe(false)
  })
})
