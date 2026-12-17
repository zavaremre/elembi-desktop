import { mkdtempSync } from 'node:fs'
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
  it('pauses the line on a cut list and sends nothing more while it is paused', async () => {
    const { getJson } = await import('./http')
    const { lineHealth } = await import('./line')
    const list = (action: string): string => `${host}/player_api.php?username=demo&password=demo&action=${action}`

    await expect(getJson(list('get_vod_streams'))).rejects.toMatchObject({ kind: 'connectionReset' })
    expect(lineHealth().state).toBe('unreachable')
    /* Home and the status line asking for the same list in the same second: held, not sent. */
    await expect(getJson(list('get_vod_streams'))).rejects.toThrow('line.unreachable')
    await expect(getJson(list('get_series'))).rejects.toThrow('line.unreachable')
    expect(requests).toBe(1)
  })
})
