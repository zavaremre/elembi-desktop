import { describe, expect, it, vi } from 'vitest'

vi.mock('./i18n', () => ({ t: (key: string, vars?: { where?: string }) => (vars?.where ? `${key}@${vars.where}` : key) }))
vi.mock('./ratelimit', () => ({ isProviderUrl: (url: string) => url.startsWith('http://saved-panel') }))

const { AnswerError, describeFailure, describeStatus, failureDetail, isNoSuchThing, isRefusedAnswer, networkKind, statusDetail, statusKind } = await import('./httperror')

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

/* What node:http throws: the system's error itself, code on it, no cause. */
const systemError = (code: string, syscall: string, message: string): Error => Object.assign(new Error(message), { code, syscall })

describe('networkKind', () => {
  it('reads node:http errors by their own code', () => {
    expect(networkKind(systemError('ECONNRESET', 'read', 'read ECONNRESET'))).toBe('connectionReset')
    expect(networkKind(Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }))).toBe('connectionReset')
    expect(networkKind(Object.assign(new Error('aborted'), { code: 'ECONNRESET' }))).toBe('connectionReset')
    expect(networkKind(systemError('ECONNREFUSED', 'connect', 'connect ECONNREFUSED 10.0.0.1:8080'))).toBe('connectionRefused')
  })

  it('calls a computer with no way out offline, not a provider that cannot be reached', () => {
    for (const code of ['ENETUNREACH', 'ENETDOWN', 'EADDRNOTAVAIL', 'EAI_AGAIN']) {
      expect(networkKind(systemError(code, 'connect', `connect ${code}`))).toBe('offline')
    }
    expect(describeFailure('http://saved-panel/x', systemError('ENETUNREACH', 'connect', 'connect ENETUNREACH'))).toBe('err.net.offline')
    expect(networkKind(systemError('ENOTFOUND', 'getaddrinfo', 'getaddrinfo ENOTFOUND panel.example'))).toBe('dns')
  })
})

describe('failureDetail', () => {
  it('keeps the system\'s code, the call and where it happened, without any address', () => {
    expect(failureDetail(systemError('ECONNRESET', 'connect', 'connect ECONNRESET 203.0.113.7:8080'), 'new')).toBe(
      'ECONNRESET connect connect ECONNRESET <address> on a new connection'
    )
    expect(failureDetail(systemError('ENOTFOUND', 'getaddrinfo', 'getaddrinfo ENOTFOUND panel.example.net'), 'new')).toBe(
      'ENOTFOUND getaddrinfo getaddrinfo ENOTFOUND <host> on a new connection'
    )
    expect(failureDetail(Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }), 'reused')).toBe(
      'ECONNRESET socket hang up on a reused connection'
    )
    expect(failureDetail(fetchFailed('ECONNRESET'), 'body')).toBe('TypeError fetch failed <- ECONNRESET connect ECONNRESET while reading the answer')
    expect(failureDetail(systemError('ECONNREFUSED', 'connect', 'connect ECONNREFUSED [2001:db8::1]:8080'), 'new')).not.toContain('2001')
  })
})

describe('describeStatus', () => {
  it('reads a refusal from a panel being checked as the panel’s', () => {
    expect(describeStatus('http://new-panel/player_api.php', 401, true)).toBe('err.http.auth')
  })

  it('calls only TMDB’s own refusal a TMDB problem', () => {
    expect(describeStatus('https://api.themoviedb.org/3/movie/1', 401)).toBe('err.http.tmdbKey')
    expect(describeStatus('https://sports-feed.example.workers.dev/day/2026-12-17', 401)).toBe('err.http.serviceRefused')
    expect(describeFailure('https://sports-feed.example.workers.dev/x', fetchFailed('ECONNREFUSED'))).toBe(
      'err.net.refused@err.where.service'
    )
    expect(describeStatus('https://notthemoviedb.org/3/x', 401)).toBe('err.http.serviceRefused')
  })

  it('names a 403 as the firewall’s block, not a wrong password', () => {
    expect(describeStatus('http://saved-panel/player_api.php', 403)).toBe('err.http.blocked')
  })

  it('never puts a status code in what the viewer reads', () => {
    for (const status of [400, 401, 402, 403, 404, 429, 500, 503]) {
      expect(describeStatus('http://saved-panel/player_api.php?action=get_vod_streams', status, true)).not.toMatch(/HTTP|\d{3}/)
      expect(describeStatus('https://api.themoviedb.org/3/movie/popular', status)).not.toMatch(/HTTP|\d{3}/)
    }
  })
})

describe('isNoSuchThing', () => {
  it('tells a question with no answer from one to ask again later', () => {
    expect([404, 422].map((status) => isNoSuchThing(new AnswerError('', status)))).toEqual([true, true])
    expect([401, 403, 408, 429, 500, 503].some((status) => isNoSuchThing(new AnswerError('', status)))).toBe(false)
    expect(isNoSuchThing(new Error('offline'))).toBe(false)
  })
})

describe('statusDetail', () => {
  it('keeps the code and what was asked for the log, never the address or the credentials', () => {
    const panel = statusDetail('http://panel.example.net:8080/player_api.php?username=someone&password=secret&action=get_vod_streams', 404, true)
    expect(panel).toBe('HTTP 404 panel player_api.php action=get_vod_streams')
    const login = statusDetail('http://panel.example.net:8080/player_api.php?username=someone&password=secret', 403, true)
    expect(login).toBe('HTTP 403 panel player_api.php')
    for (const text of [panel, login]) expect(text).not.toMatch(/someone|secret|example|8080/)
    expect(statusDetail('https://api.themoviedb.org/3/movie/popular?page=2', 401)).toBe('HTTP 401 TMDB /3/movie/popular')
    expect(statusDetail('https://sports-feed.example.workers.dev/day/2026-12-17', 503)).toBe('HTTP 503 service /day/2026-12-17')
    expect(statusDetail('not a url', 500)).toBe('HTTP 500')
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
