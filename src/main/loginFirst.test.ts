import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/*
 * A panel that answers a wrong username or password by resetting the connection, not with `auth: 0`, as the one that
 * made the dev app say "unreachable" on 2026-12-19 does. Every request is logged by path and action, so the tests
 * can say what was sent and in which order: neither the login going first nor the hint may add a single request.
 */
let userData = ''
let host = ''
let saved = { XTREAM_HOST: '', XTREAM_USER: 'demo', XTREAM_PASS: 'old' }
vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./i18n', () => ({ t: (key: string, vars?: { n?: number }) => (vars?.n ? `${key}:${vars.n}` : key) }))
vi.mock('./instanceLock', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./instanceLock')>()),
  holdAccount: async () => true
}))
vi.mock('./config', () => ({
  config: () => ({ XTREAM_MAX_PER_MINUTE: '60', ...saved }),
  savedAccount: () => `${saved.XTREAM_HOST}|${saved.XTREAM_USER}`,
  patchConfig: (patch: Partial<typeof saved>) => {
    saved = { ...saved, ...patch }
    return saved
  }
}))

let server: Server | null = null
let sent: string[] = []
/* What the panel does with a right password; a wrong one is always reset. */
let rightPassword = 'demo'

const LOGIN = { user_info: { auth: 1, status: 'Active', exp_date: null, max_connections: '1', active_cons: '0' } }
const XMLTV = '<?xml version="1.0"?><tv><channel id="one.tr"><display-name>One</display-name></channel></tv>'

beforeEach(async () => {
  vi.resetModules()
  userData = mkdtempSync(join(tmpdir(), 'elembi-hint-'))
  sent = []
  rightPassword = 'demo'
  server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://panel')
    sent.push(`${url.pathname.slice(1)}${url.searchParams.get('action') ? `:${url.searchParams.get('action')}` : ''}`)
    if (url.searchParams.get('username') !== 'demo' || url.searchParams.get('password') !== rightPassword) {
      request.socket.resetAndDestroy()
      return
    }
    if (url.pathname === '/xmltv.php') return response.end(XMLTV)
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify(url.searchParams.get('action') ? [] : LOGIN))
  })
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', () => resolve()))
  host = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  saved = { XTREAM_HOST: host, XTREAM_USER: 'demo', XTREAM_PASS: 'old' }
})

afterEach(() => {
  server?.closeAllConnections()
  server?.close()
  server = null
})

describe('a panel that resets a changed password', () => {
  it('asks for the login before any list at a first launch, and says the password may have changed after two cuts', async () => {
    const { xtream } = await import('./xtream')
    const { lineHealth } = await import('./line')
    /* Home at launch: the channels, films and series, then the status line, each its own IPC message as useHomeData asks. */
    const asked: Promise<unknown>[] = []
    for (const ask of [() => xtream.channels(), () => xtream.vod(), () => xtream.series(), () => xtream.status()]) {
      asked.push(ask().catch(() => null))
      await new Promise((resolve) => setImmediate(resolve))
    }
    await Promise.all(asked)
    /* The login and the gate's one more try on a new connection, then nothing: the two requests sent before, but the login. */
    expect(sent).toEqual(['player_api.php', 'player_api.php'])
    expect(lineHealth()).toMatchObject({ state: 'unreachable', hint: 'credentials' })
  })

  it('asks for the login before an old guide too, when the catalogue is still fresh', async () => {
    const channel = { id: 1, num: 1, name: 'One', logo: null, group: 'TR', epgId: 'one.tr', country: 'TR', url: '', archive: false, adult: false }
    writeFileSync(join(userData, 'catalog-channels.json'), JSON.stringify({ at: Date.now(), data: [channel], account: `${host}|demo` }))
    const { xtream } = await import('./xtream')
    const { lineHealth } = await import('./line')
    await xtream.epg(1, 8, false).catch(() => null)
    expect(sent).toEqual(['player_api.php', 'player_api.php'])
    expect(lineHealth().hint).toBe('credentials')
  })

  it('keeps the launch to the same requests with the right password, the login first', async () => {
    saved.XTREAM_PASS = 'demo'
    const { xtream } = await import('./xtream')
    const status = await xtream.status()
    expect(status.ok).toBe(true)
    expect(sent[0]).toBe('player_api.php')
    expect(sent.filter((request) => request === 'player_api.php')).toHaveLength(1)
    expect(sent).toHaveLength(7)
    /* Asked again later in the run, a list waits for nothing: the first login has been answered. */
    sent = []
    const { clearCache } = await import('./http')
    /* What the refresh button does: the saved lists expired and the kept answers dropped. */
    clearCache()
    xtream.resetGuideCache()
    await xtream.channels()
    expect(sent).toEqual(['player_api.php:get_live_categories', 'player_api.php:get_live_streams'])
  })

  it('tells the setup screen the details may be wrong when the check is cut, and lets a new password through the pause', async () => {
    const { xtream } = await import('./xtream')
    const { lineHealth } = await import('./line')
    /* Another subscription being added: the hint for the setup screen, nothing recorded on the saved line. */
    const other = await xtream.connect({ host, user: 'someone', pass: 'x' })
    expect(other).toMatchObject({ ok: false, hint: 'credentials' })
    expect(lineHealth()).toEqual({ state: 'ok' })

    await xtream.status()
    expect(lineHealth()).toMatchObject({ state: 'unreachable', hint: 'credentials' })
    sent = []
    /* The same old password stays held: the gate would only extend whatever the panel is doing. */
    expect(await xtream.connect({ host, user: 'demo', pass: 'old' })).toMatchObject({ ok: false, message: 'line.hint.held:2' })
    expect(sent).toEqual([])
    /* The new one from the provider: one check, accepted, and the line is clear. */
    const renewed = await xtream.connect({ host, user: 'demo', pass: 'demo' })
    expect(renewed.ok).toBe(true)
    expect(sent[0]).toBe('player_api.php')
    expect(lineHealth()).toEqual({ state: 'ok' })
  })

  it('does not knock again on a panel still holding the line when its subscription is deleted and entered anew', async () => {
    const { xtream } = await import('./xtream')
    const { forgetLine, lineHealth, mayAskSavedPanel } = await import('./line')
    await xtream.status()
    expect(lineHealth()).toMatchObject({ state: 'unreachable', hint: 'credentials' })
    sent = []
    forgetLine(host, 'demo')
    saved = { XTREAM_HOST: '', XTREAM_USER: '', XTREAM_PASS: '' }
    /* What is left on disk says nothing of the subscription but the pause. */
    const record = readFileSync(join(userData, 'line-health.json'), 'utf8')
    expect(record).not.toContain('127.0.0.1')
    expect(record).not.toContain('demo')
    expect(lineHealth()).toEqual({ state: 'ok' })
    expect(mayAskSavedPanel()).toBe(false)

    expect(await xtream.connect({ host, user: 'demo', pass: 'old' })).toMatchObject({ ok: false, message: 'line.hint.held:2' })
    expect(sent).toEqual([])
    /* Another subscription owes that panel nothing and is checked at once. */
    await xtream.connect({ host, user: 'someone', pass: 'x' })
    expect(sent[0]).toBe('player_api.php')
  })

  it('leaves no record of a line that was fine', async () => {
    const { forgetLine } = await import('./line')
    writeFileSync(join(userData, 'line-health.json'), JSON.stringify({ account: `${host}|demo`, health: { state: 'ok' } }))
    forgetLine(host, 'demo')
    expect(existsSync(join(userData, 'line-health.json'))).toBe(false)
  })

  it('says nothing about the details for a panel that refuses them with auth 0', async () => {
    server?.removeAllListeners('request')
    server?.on('request', (request, response) => {
      sent.push(new URL(request.url ?? '/', 'http://panel').pathname)
      response.setHeader('content-type', 'application/json')
      response.end(JSON.stringify({ user_info: { auth: 0 } }))
    })
    const { xtream } = await import('./xtream')
    const { lineHealth } = await import('./line')
    await Promise.all([xtream.channels().catch(() => null), xtream.status()])
    /* The login is refused and the list waiting on it is never sent. */
    expect(sent).toEqual(['/player_api.php'])
    expect(lineHealth()).toEqual({ state: 'badCredentials' })
  })
})
