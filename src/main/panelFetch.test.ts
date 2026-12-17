import { createServer, type Server } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./i18n', () => ({ t: (key: string) => key }))
vi.mock('./ratelimit', () => ({ isProviderUrl: () => true }))

const { panelFetch, readPanelBody } = await import('./panelFetch')
const { ProviderError } = await import('./lineHealth')
const { PANEL_USER_AGENT } = await import('./userAgent')

/*
 * A panel that keeps connections alive and then, like a router or firewall that forgot an idle one,
 * resets a socket reused after `idleMs`. With `resetFresh`, it cuts every new connection instead,
 * which is the block's own signature.
 */
function panel({ idleMs = Infinity, resetFresh = false }: { idleMs?: number; resetFresh?: boolean }): Promise<string> {
  server = createServer((request, response) => {
    agents.push(request.headers['user-agent'])
    response.setHeader('keep-alive', 'timeout=60')
    response.end('{"user_info":{"auth":1}}')
  })
  server.keepAliveTimeout = 60_000
  server.on('connection', (socket: Socket) => {
    let last = 0
    socket.prependListener('data', () => {
      if (resetFresh || (last > 0 && Date.now() - last > idleMs)) socket.resetAndDestroy()
      last = Date.now()
    })
  })
  return new Promise((resolve) => server?.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${(server?.address() as AddressInfo).port}`)))
}

let server: Server | null = null
const agents: (string | undefined)[] = []
afterEach(() => {
  agents.length = 0
  server?.closeAllConnections()
  server?.close()
  server = null
})

const failure = async (url: string): Promise<InstanceType<typeof ProviderError>> => {
  const error = await panelFetch(url).then(
    () => null,
    (caught: unknown) => caught
  )
  if (!(error instanceof ProviderError)) throw new Error('expected a ProviderError')
  return error
}

describe('panelFetch', () => {
  it('names the app to the panel instead of Node\'s default', async () => {
    const origin = await panel({})
    await (await panelFetch(`${origin}/player_api.php`, { headers: { 'User-Agent': 'node' } })).text()
    expect(agents).toEqual([PANEL_USER_AGENT])
  })

  it('marks a reset on a kept-alive socket the network forgot as stale', async () => {
    const origin = await panel({ idleMs: 50 })
    await (await panelFetch(`${origin}/player_api.php`)).text()
    await new Promise((resolve) => setTimeout(resolve, 120))
    const error = await failure(`${origin}/player_api.php`)
    expect(error.kind).toBe('connectionReset')
    expect(error.staleConnection).toBe(true)
    /* The next try opens a new connection and is answered. */
    await expect(panelFetch(`${origin}/player_api.php`).then((response) => response.status)).resolves.toBe(200)
  })

  it('does not call a reset on a new connection stale', async () => {
    const origin = await panel({ resetFresh: true })
    const error = await failure(`${origin}/player_api.php`)
    expect(error.kind).toBe('connectionReset')
    expect(error.staleConnection).toBe(false)
  })

  it('does not call a refused connection stale', async () => {
    const origin = await panel({})
    await (await panelFetch(`${origin}/player_api.php`)).text()
    server?.closeAllConnections()
    await new Promise<void>((resolve) => server?.close(() => resolve()))
    server = null
    const error = await failure(`${origin}/player_api.php`)
    expect(error.kind).toBe('connectionRefused')
    expect(error.staleConnection).toBe(false)
  })
})

/* A panel that sends the headers and the start of a long list, then cuts the connection, as a firewall does. */
function cuttingPanel(): Promise<string> {
  server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'application/json', 'content-length': '100000' })
    response.write('[{"stream_id":1,')
    setTimeout(() => response.socket?.destroy(), 20)
  })
  return new Promise((resolve) => server?.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${(server?.address() as AddressInfo).port}`)))
}

describe('readPanelBody', () => {
  it('names an answer cut off after its headers as a drop, not a bare "terminated"', async () => {
    const url = `${await cuttingPanel()}/player_api.php?action=get_vod_streams`
    const response = await panelFetch(url)
    const error = await readPanelBody(url, () => response.json()).then(
      () => null,
      (caught: unknown) => caught
    )
    expect(error).toBeInstanceOf(ProviderError)
    expect((error as InstanceType<typeof ProviderError>).kind).toBe('connectionReset')
    /* The answer had begun on that connection, so it is no forgotten idle socket worth one more try. */
    expect((error as InstanceType<typeof ProviderError>).staleConnection).toBe(false)
    expect((error as Error).message).toBe('err.net.reset')
  })

  it('names a body that did not arrive in time as a timeout', async () => {
    const url = `${await cuttingPanel()}/player_api.php`
    const controller = new AbortController()
    const response = await panelFetch(url, { signal: controller.signal })
    const reading = readPanelBody(url, () => response.text())
    controller.abort()
    await expect(reading).rejects.toMatchObject({ kind: 'timeout' })
  })

  it('passes a whole answer that is not JSON on as it is: it says nothing about the line', async () => {
    const origin = await panel({})
    const malformed = readPanelBody(origin, async () => JSON.parse('{"user_info":'))
    await expect(malformed).rejects.toBeInstanceOf(SyntaxError)
  })
})
