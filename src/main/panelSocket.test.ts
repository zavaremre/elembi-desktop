import { mkdtempSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/*
 * The panel gets one kept-alive connection (panelFetch.ts, maxSockets 1). A failed answer nobody read, a body cut off
 * or one that stopped coming must not leave it taken: on 2026-12-20 a login answered 502 (an HTML page, as Cloudflare
 * sends in front of a panel) kept that connection, and Home stayed loading for minutes with no list ever sent. Each
 * test checks that the next request leaves at the gate's pace, not when the server finally closes the connection.
 */
let userData = ''
let saved = { XTREAM_HOST: '', XTREAM_USER: 'demo', XTREAM_PASS: 'demo' }
vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./i18n', () => ({ t: (key: string, vars?: { n?: number }) => (vars?.n ? `${key}:${vars.n}` : key) }))
vi.mock('./instanceLock', () => ({ holdAccount: async () => true }))
vi.mock('./config', () => ({
  config: () => ({ XTREAM_MAX_PER_MINUTE: '60', ...saved }),
  savedAccount: () => `${saved.XTREAM_HOST}|${saved.XTREAM_USER}`,
  patchConfig: (patch: Partial<typeof saved>) => {
    saved = { ...saved, ...patch }
    return saved
  }
}))

/* Generous next to the gate's 300 ms, far under the minute the server keeps a connection open. */
const NO_WAIT_MS = 1_500

const LOGIN = { user_info: { auth: 1, status: 'Active', exp_date: null, max_connections: '1', active_cons: '0' } }
const EDGE_PAGE = `<!DOCTYPE html><html><head><title>502: Bad gateway</title></head><body>${'<p>Bad gateway</p>'.repeat(150)}</body></html>`

type Handler = (request: IncomingMessage, response: ServerResponse, what: string) => boolean

let server: Server | null = null
let sent: { what: string; at: number; connection: number }[] = []
let closed: number[] = []
/* Answers a request itself when it returns true; everything else is a working panel. */
let special: Handler = () => false
let host = ''

function nameOf(url: URL): string {
  if (url.pathname === '/xmltv.php') return 'xmltv'
  return url.searchParams.get('action') ?? 'login'
}

beforeEach(async () => {
  vi.resetModules()
  userData = mkdtempSync(join(tmpdir(), 'elembi-socket-'))
  sent = []
  closed = []
  special = () => false
  let connections = 0
  server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://panel')
    const what = nameOf(url)
    sent.push({ what, at: Date.now(), connection: (request.socket as Socket & { id: number }).id })
    if (special(request, response, what)) return
    if (what === 'xmltv') return response.end('<?xml version="1.0"?><tv></tv>')
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify(what === 'login' ? LOGIN : []))
  })
  /* An edge in front of a panel keeps an idle connection for minutes; the old client waited for exactly that. */
  server.keepAliveTimeout = 60_000
  server.on('connection', (socket: Socket & { id: number }) => {
    socket.id = ++connections
    socket.on('close', () => closed.push(socket.id))
  })
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', () => resolve()))
  host = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  saved = { XTREAM_HOST: host, XTREAM_USER: 'demo', XTREAM_PASS: 'demo' }
})

afterEach(() => {
  server?.closeAllConnections()
  server?.close()
  server = null
})

const edgePage = (status: number) => (response: ServerResponse): void => {
  response.writeHead(status, { 'content-type': 'text/html; charset=UTF-8', 'content-length': Buffer.byteLength(EDGE_PAGE), server: 'cloudflare' })
  response.end(EDGE_PAGE)
}

/* Home at launch: the channels, films and series, then the status line, each its own IPC message. */
async function launchHome(): Promise<{ ok: boolean }> {
  const { xtream } = await import('./xtream')
  const asked: Promise<unknown>[] = []
  for (const ask of [() => xtream.channels(), () => xtream.vod(), () => xtream.series()]) {
    asked.push(ask().catch(() => null))
    await new Promise((resolve) => setImmediate(resolve))
  }
  const status = xtream.status()
  await Promise.all(asked)
  return status
}

/*
 * A timeout holds the saved line for two minutes (lineHealth.ts), so the next request in the tests is a subscription
 * check, which the line's state does not stop: it goes through the same gate and the same connection pool.
 */
async function expectNextAtOnce(): Promise<void> {
  const { getJson } = await import('./http')
  const { lineHealth } = await import('./line')
  expect(lineHealth().state).toBe('unreachable')
  const started = Date.now()
  await getJson(`${host}/player_api.php?username=demo&password=demo&action=get_series`, { provider: true })
  expect(Date.now() - started).toBeLessThan(NO_WAIT_MS)
}

const gaps = (): number[] => sent.slice(1).map((request, index) => request.at - sent[index].at)

describe('the panel\'s one connection after a failed answer', () => {
  it('sends the lists at the gate\'s pace after a login answered 502 with a page, and nothing more', async () => {
    special = (_request, response, what) => {
      if (what !== 'login') return false
      edgePage(502)(response)
      return true
    }
    const status = await launchHome()
    expect(status.ok).toBe(false)
    expect(sent.map((request) => request.what)).toEqual([
      'login',
      'get_live_categories',
      'get_live_streams',
      'get_vod_categories',
      'get_vod_streams',
      'get_series_categories',
      'get_series'
    ])
    expect(Math.max(...gaps())).toBeLessThan(NO_WAIT_MS)
    /* The page, already here in full, was read away: the lists went on the same connection, one as before. */
    expect(new Set(sent.map((request) => request.connection)).size).toBe(1)
    /* One server error says nothing about the line: no hold, no retry. */
    const { lineHealth } = await import('./line')
    expect(lineHealth()).toEqual({ state: 'ok' })
  }, 10_000)

  it('reads away a gzip page as well, and keeps the connection', async () => {
    const page = gzipSync(EDGE_PAGE)
    special = (_request, response, what) => {
      if (what !== 'login') return false
      response.writeHead(502, { 'content-type': 'text/html', 'content-encoding': 'gzip', 'content-length': page.length })
      response.end(page)
      return true
    }
    const { getJson } = await import('./http')
    await expect(getJson(`${host}/player_api.php?username=demo&password=demo`)).rejects.toMatchObject({ kind: 'other' })
    const started = Date.now()
    await getJson(`${host}/player_api.php?username=demo&password=demo&action=get_series`)
    expect(Date.now() - started).toBeLessThan(NO_WAIT_MS)
    expect(new Set(sent.map((request) => request.connection)).size).toBe(1)
  }, 10_000)

  it('cuts a failed answer whose page is still coming, and sends the next request at once on a new connection', async () => {
    special = (_request, response, what) => {
      if (what !== 'login') return false
      response.writeHead(502, { 'content-type': 'text/html', 'content-length': Buffer.byteLength(EDGE_PAGE) })
      response.write(EDGE_PAGE.slice(0, 200))
      return true
    }
    const { getJson } = await import('./http')
    await expect(getJson(`${host}/player_api.php?username=demo&password=demo`)).rejects.toMatchObject({ kind: 'other' })
    const started = Date.now()
    await getJson(`${host}/player_api.php?username=demo&password=demo&action=get_series`)
    expect(Date.now() - started).toBeLessThan(NO_WAIT_MS)
    expect(closed).toContain(sent[0].connection)
    expect(sent[1].connection).not.toBe(sent[0].connection)
  }, 10_000)

  it('reads a 503 once, then the next login is answered at once', async () => {
    let first = true
    special = (_request, response, what) => {
      if (what !== 'login' || !first) return false
      first = false
      edgePage(503)(response)
      return true
    }
    const { getJson } = await import('./http')
    const login = `${host}/player_api.php?username=demo&password=demo`
    await expect(getJson(login)).rejects.toMatchObject({ kind: 'other' })
    const started = Date.now()
    await expect(getJson(login)).resolves.toEqual(LOGIN)
    expect(Date.now() - started).toBeLessThan(NO_WAIT_MS)
    expect(sent.map((request) => request.what)).toEqual(['login', 'login'])
  }, 10_000)

  it('sends the next list at once after a list answered 502', async () => {
    special = (_request, response, what) => {
      if (what !== 'get_live_categories') return false
      edgePage(502)(response)
      return true
    }
    await launchHome()
    /* The channel list itself was already asked beside its categories; nothing is sent twice. */
    expect(sent.map((request) => request.what)).toEqual([
      'login',
      'get_live_categories',
      'get_live_streams',
      'get_vod_categories',
      'get_vod_streams',
      'get_series_categories',
      'get_series'
    ])
    expect(Math.max(...gaps())).toBeLessThan(NO_WAIT_MS)
  }, 10_000)

  it('asks the panel again at once after the guide answered 502', async () => {
    special = (_request, response, what) => {
      if (what !== 'xmltv') return false
      edgePage(502)(response)
      return true
    }
    const { guide } = await import('./xmltv')
    await expect(guide()).rejects.toMatchObject({ kind: 'other' })
    const guideAt = Date.now()
    expect(sent.map((request) => request.what)).toEqual(['xmltv'])
    const { getJson } = await import('./http')
    await getJson(`${host}/player_api.php?username=demo&password=demo&action=get_series_info&series_id=1`)
    expect(sent.at(-1)?.what).toBe('get_series_info')
    expect(sent.at(-1)!.at - guideAt).toBeLessThan(NO_WAIT_MS)
  }, 10_000)

  it('sends the gate\'s one more try at once after a body cut off half way', async () => {
    let first = true
    special = (_request, response, what) => {
      if (what !== 'get_vod_streams' || !first) return false
      first = false
      response.writeHead(200, { 'content-type': 'application/json', 'content-length': '100000' })
      response.write('[{"stream_id":1,')
      setTimeout(() => response.socket?.destroy(), 20)
      return true
    }
    const { getJson } = await import('./http')
    const list = `${host}/player_api.php?username=demo&password=demo&action=get_vod_streams`
    /* A first drop is tried once more (ratelimit.ts); that try must not wait for the cut connection. */
    await expect(getJson(list)).resolves.toEqual([])
    expect(sent.map((request) => request.what)).toEqual(['get_vod_streams', 'get_vod_streams'])
    expect(Math.max(...gaps())).toBeLessThan(NO_WAIT_MS)
    expect(sent[1].connection).not.toBe(sent[0].connection)
  }, 10_000)

  it('closes a body that stopped coming when its time runs out, and sends the next request at once', async () => {
    special = (_request, response, what) => {
      if (what !== 'get_vod_streams') return false
      response.writeHead(200, { 'content-type': 'application/json', 'content-length': '100000' })
      response.write('[{"stream_id":1,')
      return true
    }
    const { getJson } = await import('./http')
    const list = `${host}/player_api.php?username=demo&password=demo&action=get_vod_streams`
    await expect(getJson(list, { timeout: 400 })).rejects.toMatchObject({ kind: 'timeout' })
    await expectNextAtOnce()
    /* The stalled connection is closed, not left for the server to time out. */
    expect(closed).toContain(sent[0].connection)
    expect(sent[1].connection).not.toBe(sent[0].connection)
  }, 10_000)

  it('gives up a request with no answer at all when its time runs out, and sends the next at once', async () => {
    special = (_request, _response, what) => what === 'get_vod_streams'
    const { getJson } = await import('./http')
    const list = `${host}/player_api.php?username=demo&password=demo&action=get_vod_streams`
    await expect(getJson(list, { timeout: 400 })).rejects.toMatchObject({ kind: 'timeout' })
    await expectNextAtOnce()
    expect(sent.map((request) => request.what)).toEqual(['get_vod_streams', 'get_series'])
  }, 10_000)
})

describe('panelFetch never leaves its one socket taken', () => {
  it('closes an answer its caller left unread when the next request starts', async () => {
    special = (_request, response, what) => {
      if (what !== 'login') return false
      edgePage(502)(response)
      return true
    }
    const { panelFetch } = await import('./panelFetch')
    const failed = await panelFetch(`${host}/player_api.php`)
    expect(failed.status).toBe(502)
    /* Neither read nor discarded: a caller that forgot. */
    const started = Date.now()
    const next = await panelFetch(`${host}/player_api.php?action=get_series`)
    await next.text()
    expect(Date.now() - started).toBeLessThan(NO_WAIT_MS)
  }, 10_000)

  it('closes a gzip answer whose reader stopped early, as reading a playlist\'s opening does', async () => {
    const lines = Array.from({ length: 4_000 }, (_, index) => `#EXTINF:-1,Channel ${index * 7919}\nhttp://example.invalid/live/${index * 104_729}.ts\n`)
    const playlist = gzipSync(`#EXTM3U\n${lines.join('')}`)
    /* The opening arrives; the rest is still on its way when the reader has what it needs. */
    special = (_request, response, what) => {
      if (what !== 'get_series_categories') return false
      response.writeHead(200, { 'content-encoding': 'gzip', 'content-length': playlist.length })
      response.write(playlist.subarray(0, 4_096))
      return true
    }
    const { panelFetch } = await import('./panelFetch')
    const opened = await panelFetch(`${host}/player_api.php?action=get_series_categories`)
    const reader = opened.body.getReader()
    await reader.read()
    await reader.cancel()
    /* Closed then, not only when the next request comes. */
    for (let waited = 0; !closed.includes(sent[0].connection) && waited < NO_WAIT_MS; waited += 20) {
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    expect(closed).toContain(sent[0].connection)
    const started = Date.now()
    await (await panelFetch(`${host}/player_api.php?action=get_series`)).text()
    expect(Date.now() - started).toBeLessThan(NO_WAIT_MS)
  }, 10_000)

  it('settles a request still waiting for the socket when its time runs out, and never sends it', async () => {
    /* Two requests at once, which the gate never allows: the second can only wait for the first one's socket. */
    special = (_request, _response, what) => what === 'get_vod_streams'
    const { panelFetch } = await import('./panelFetch')
    const first = new AbortController()
    const holding = panelFetch(`${host}/player_api.php?action=get_vod_streams`, { signal: first.signal }).catch((error: unknown) => error)
    await new Promise((resolve) => setTimeout(resolve, 100))
    const second = new AbortController()
    setTimeout(() => second.abort(), 200)
    const started = Date.now()
    await expect(panelFetch(`${host}/player_api.php?action=get_series`, { signal: second.signal })).rejects.toMatchObject({ kind: 'timeout' })
    expect(Date.now() - started).toBeLessThan(NO_WAIT_MS)
    first.abort()
    await holding
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(sent.map((request) => request.what)).toEqual(['get_vod_streams'])
  }, 10_000)
})
