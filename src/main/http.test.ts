import { mkdtempSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/*
 * A panel whose firewall cuts the long lists after their first bytes. Before, the cut surfaced as a bare
 * "terminated" the gate did not count: the line stayed open and every caller sent the list again.
 */
let userData = ''
let host = ''
vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./i18n', () => ({ t: (key: string) => key }))
vi.mock('./config', () => ({
  config: () => ({ XTREAM_MAX_PER_MINUTE: '60', XTREAM_HOST: host, XTREAM_USER: 'demo' }),
  savedAccount: () => `${host}|demo`
}))

let server: Server | null = null
let requests = 0

beforeEach(async () => {
  vi.resetModules()
  userData = mkdtempSync(join(tmpdir(), 'elembi-http-'))
  requests = 0
  server = createServer((_request, response) => {
    requests++
    response.writeHead(200, { 'content-type': 'application/json', 'content-length': '100000' })
    response.write('[{"stream_id":1,')
    setTimeout(() => response.socket?.destroy(), 20)
  })
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', () => resolve()))
  host = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterEach(() => {
  server?.closeAllConnections()
  server?.close()
  server = null
})

describe('getJson against a panel that cuts its answers', () => {
  it('tries a cut list once more, then pauses the line and sends nothing more while it is paused', async () => {
    const { getJson } = await import('./http')
    const { lineHealth } = await import('./line')
    const list = (action: string): string => `${host}/player_api.php?username=demo&password=demo&action=${action}`

    await expect(getJson(list('get_vod_streams'))).rejects.toMatchObject({ kind: 'connectionReset' })
    expect(lineHealth().state).toBe('unreachable')
    /* Home and the status line asking for the same list in the same second: held, not sent. */
    await expect(getJson(list('get_vod_streams'))).rejects.toThrow('line.unreachable')
    await expect(getJson(list('get_series'))).rejects.toThrow('line.unreachable')
    /* The first cut and one more try on a new connection; nothing after the second. */
    expect(requests).toBe(2)
    /* The record says what the system saw, where in the request, and that it was the second try. */
    const record = JSON.parse(readFileSync(join(userData, 'line-health.json'), 'utf8')) as { cause: { kind: string; detail: string } }
    expect(record.cause.kind).toBe('connectionReset')
    expect(record.cause.detail).toMatch(/ECONNRESET.*while reading the answer \(second try in a row\)/)
    expect(record.cause.detail).not.toContain('127.0.0.1')
  })
})

describe('getJson for anything but the panel', () => {
  it('keeps no answer asked for with ttl 0, but still sends one request for two callers at once', async () => {
    const fetched = vi.fn(async () => new Response('{"ok":true}', { status: 200 }))
    vi.stubGlobal('fetch', fetched)
    const { getJson } = await import('./http')
    const ask = (): Promise<unknown> => getJson('https://api.themoviedb.org/3/search/movie?query=a', { ttl: 0 })
    await Promise.all([ask(), ask()])
    expect(fetched).toHaveBeenCalledTimes(1)
    await ask()
    expect(fetched).toHaveBeenCalledTimes(2)
    vi.unstubAllGlobals()
  })

  it('sends TMDB its own headers (the Bearer token) through fetch, never through the panel client', async () => {
    const seen: { authorization?: string; agent?: string }[] = []
    const tmdb = createServer((request, response) => {
      seen.push({ authorization: request.headers.authorization, agent: request.headers['user-agent'] })
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end('{"results":[]}')
    })
    await new Promise<void>((resolve) => tmdb.listen(0, '127.0.0.1', () => resolve()))
    /* Another port is another host: the panel is `host`, this stands in for api.themoviedb.org. */
    const origin = `http://127.0.0.1:${(tmdb.address() as AddressInfo).port}`
    const panelFetchSpy = vi.fn()
    vi.doMock('./panelFetch', async (original) => ({ ...(await original<typeof import('./panelFetch')>()), panelFetch: panelFetchSpy }))
    const { getJson } = await import('./http')
    await expect(getJson(`${origin}/3/movie/popular`, { headers: { Authorization: 'Bearer test-token', accept: 'application/json' } })).resolves.toEqual({
      results: []
    })
    expect(seen).toEqual([{ authorization: 'Bearer test-token', agent: 'node' }])
    expect(panelFetchSpy).not.toHaveBeenCalled()
    vi.doUnmock('./panelFetch')
    tmdb.closeAllConnections()
    tmdb.close()
  })
})
