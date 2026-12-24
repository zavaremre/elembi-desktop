import { mkdtempSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

let userData = ''
let host = ''
vi.mock('electron', () => ({ app: { getPath: () => userData } }))
vi.mock('./i18n', () => ({ t: (key: string) => key }))
vi.mock('./instanceLock', () => ({ holdAccount: async () => true }))
vi.mock('./config', () => ({
  config: () => ({ XTREAM_MAX_PER_MINUTE: '60', XTREAM_HOST: host, XTREAM_USER: 'demo', XTREAM_PASS: 'demo' }),
  savedAccount: () => `${host}|demo`,
  patchConfig: () => ({})
}))

const CATEGORIES = [
  { category_id: '1', category_name: '[TR] Spor' },
  { category_id: '2', category_name: '[DE] Spor' },
  { category_id: '3', category_name: 'Genel' }
]
const STREAMS = [
  { num: 1, stream_id: 1, name: 'Saha 1', category_id: '1' },
  { num: 2, stream_id: 2, name: 'Nord Sport', category_id: '2' },
  { num: 3, stream_id: 3, name: 'Deniz TV', category_id: '3' }
]

let server: Server | null = null

beforeEach(async () => {
  userData = mkdtempSync(join(tmpdir(), 'elembi-groups-'))
  server = createServer((request, response) => {
    const action = new URL(request.url ?? '/', 'http://panel').searchParams.get('action')
    const answers: Record<string, unknown> = { get_live_categories: CATEGORIES, get_live_streams: STREAMS }
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify(action ? (answers[action] ?? []) : { user_info: { auth: 1, status: 'Active', exp_date: null, max_connections: '1', active_cons: '0' } }))
  })
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', () => resolve()))
  host = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterEach(() => {
  server?.closeAllConnections()
  server?.close()
  server = null
})

it('keeps the country a group is labelled with beside its cleaned name', async () => {
  const { xtream } = await import('./xtream')
  const channels = await xtream.channels()
  expect(channels.map((channel) => [channel.group, channel.groupCountry])).toEqual([
    ['Spor', 'TR'],
    ['Spor', 'DE'],
    ['Genel', undefined]
  ])
})
