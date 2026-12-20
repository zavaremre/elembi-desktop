import http, { type IncomingMessage } from 'node:http'
import https from 'node:https'
import { Readable } from 'node:stream'
import { createGunzip, createInflate } from 'node:zlib'
import { describeFailure, failureDetail, networkKind, ProviderError } from './httperror'
import { panelRequestHeaders } from './userAgent'

/*
 * The one way the main process talks to the panel: a plain HTTP/1.1 client, not Node's fetch.
 *
 * Node's fetch (undici) sends what a browser sends: `accept-language: *` and `sec-fetch-mode: cors` on every
 * request, which nothing lets a caller remove. A panel's firewall sorts clients by such details. node:http sends
 * exactly the lines panelRequestHeaders builds, in that order, as a media player (OkHttp on the phones) does.
 *
 * One kept-alive connection per panel (maxSockets 1): requests never overlap anyway (withProvider), and with a
 * single socket a request that fails on a reused connection is followed by one on a new connection, so a socket
 * the network forgot while it sat idle can be told apart from a panel that drops us: node:http marks the request
 * itself (`reusedSocket`). An idle socket is closed after IDLE_SOCKET_MS, well before a home router forgets it.
 *
 * That one socket must never stay taken. node:http hands it back only once an answer's body has been read to its end,
 * and reports a request aborted while it waited for a socket only once it gets one. So an answer nobody read (the HTML
 * page of a 502 in front of a panel, as Cloudflare sends) kept the socket for as long as the server kept the
 * connection open, and every later request waited in the agent's queue with its timeout never firing, holding the gate
 * (2026-12-20: a login answered 502 left Home loading for minutes, no list ever sent). Hence: a failed answer is
 * discarded (`discard`), an answer still unread when the next request starts is ended, and a timeout settles the
 * request at once, whether or not it ever had a socket.
 */

const IDLE_SOCKET_MS = 30_000

const agentOptions = { keepAlive: true, maxSockets: 1, maxFreeSockets: 1, timeout: IDLE_SOCKET_MS }
const agents = { http: new http.Agent(agentOptions), https: new https.Agent(agentOptions) }

/*
 * Answers whose body has not been read to its end; each holds its connection. Requests never overlap (withProvider
 * runs one at a time and holds the gate until the body is read), so one still here when the next request starts has
 * been left by its caller and is ended then.
 */
const unread = new Set<IncomingMessage>()
/* Answers a reader has started on (text, json, body): ended early, they are cut, never read away under that reader. */
const reading = new WeakSet<IncomingMessage>()

/*
 * Ends an answer that was not read to its end. One already here in full (a 502's page) is read away, so the connection
 * stays for the next request, one connection as before; one still on its way is cut with its connection, and the next
 * request opens a fresh one rather than waiting for the rest.
 */
function endAnswer(res: IncomingMessage): void {
  unread.delete(res)
  if (res.readableEnded || res.destroyed) return
  if (!res.complete || reading.has(res)) {
    res.destroy()
    return
  }
  /* Unpiped first: a gzip answer is piped into its unpacker, which stops taking it once its buffer is full. */
  res.unpipe()
  res.resume()
}

function closeUnread(): void {
  for (const res of [...unread]) endAnswer(res)
}

/* node:http's own words for an aborted request, so the line's record reads the same whichever side noticed first. */
function abortError(): Error {
  return Object.assign(new Error('The operation was aborted'), { name: 'AbortError', code: 'ABORT_ERR' })
}

/** What callers read from an answer; the parts of fetch's Response the app uses. */
export interface PanelResponse {
  readonly status: number
  readonly ok: boolean
  readonly headers: Headers
  /** The body as a web stream, for reading only the opening of a long playlist. */
  readonly body: ReadableStream<Uint8Array>
  text(): Promise<string>
  json(): Promise<unknown>
  /** Gives the answer up unread (a failed status nobody reads), so its connection is not left taken. */
  discard(): void
}

export interface PanelInit {
  headers?: Record<string, string>
  signal?: AbortSignal
}

/* The answer's body, unpacked; a cut or reset reaches the reader as an error. */
function decoded(res: IncomingMessage): Readable {
  const encoding = (res.headers['content-encoding'] ?? '').toLowerCase()
  const unpack = encoding === 'gzip' ? createGunzip() : encoding === 'deflate' ? createInflate() : null
  if (!unpack) return res
  res.on('error', (error) => unpack.destroy(error))
  /* A reader that stops early (the opening of a playlist) closes the unpacker only; the answer under it is ended too. */
  unpack.on('close', () => endAnswer(res))
  return res.pipe(unpack)
}

function answer(res: IncomingMessage): PanelResponse {
  const stream = decoded(res)
  const headers = new Headers()
  for (const [name, value] of Object.entries(res.headers)) {
    if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value)
  }
  const status = res.statusCode ?? 0
  const text = async (): Promise<string> => {
    reading.add(res)
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array))
    return Buffer.concat(chunks).toString('utf8')
  }
  return {
    status,
    ok: status >= 200 && status < 300,
    headers,
    get body() {
      reading.add(res)
      return Readable.toWeb(stream) as ReadableStream<Uint8Array>
    },
    text,
    json: async () => JSON.parse(await text()) as unknown,
    discard: () => endAnswer(res)
  }
}

/** The panel's answer, or a ProviderError naming why none came. Callers hold the gate (withProvider). */
export function panelFetch(url: string | URL, init: PanelInit = {}): Promise<PanelResponse> {
  const target = new URL(url.toString())
  const href = target.toString()
  const secure = target.protocol === 'https:'
  const lines = panelRequestHeaders(target.host, init.headers)
  closeUnread()
  return new Promise((resolve, reject) => {
    let answered = false
    const { signal } = init
    const fail = (error: unknown, stale: boolean): void => {
      if (answered) return
      answered = true
      signal?.removeEventListener('abort', onAbort)
      reject(new ProviderError(describeFailure(href, error, true), networkKind(error), stale, failureDetail(error, stale ? 'reused' : 'new')))
    }
    /*
     * Settled here rather than by node:http's own error, which waits for the request to have a socket: a request still
     * queued for one when its time ran out never failed, and the gate it held never opened. node:http destroys the
     * request as well, so nothing of it reaches the panel later.
     */
    const onAbort = (): void => fail(abortError(), false)
    if (signal?.aborted) {
      onAbort()
      return
    }
    const request = (secure ? https : http).request(
      {
        protocol: target.protocol,
        hostname: target.hostname.replace(/^\[|\]$/g, ''),
        port: target.port || (secure ? 443 : 80),
        path: `${target.pathname}${target.search}`,
        method: 'GET',
        agent: secure ? agents.https : agents.http,
        signal,
        /* Host is the first line panelRequestHeaders gives; node:http must not add a second. */
        setHost: false,
        headers: lines.flat()
      },
      (res) => {
        if (answered) {
          /* Answered after it had already timed out: nobody will read this one. */
          res.destroy()
          return
        }
        answered = true
        signal?.removeEventListener('abort', onAbort)
        unread.add(res)
        res.once('close', () => unread.delete(res))
        /* After the answer began, a failure belongs to the body: the reader sees it. */
        request.on('error', (error) => res.destroy(error))
        resolve(answer(res))
      }
    )
    request.on('error', (error) => {
      /* Cut before any answer on a socket kept from an earlier one: the network forgot it, the panel said nothing. */
      fail(error, networkKind(error) === 'connectionReset' && request.reusedSocket)
    })
    signal?.addEventListener('abort', onAbort, { once: true })
    request.end()
  })
}

/**
 * Reads an answer's body, naming a body the panel cut off or that did not arrive in time as the drop or timeout it
 * is. The answer resolves once the headers are in; a firewall that cuts the multi-megabyte lists after that point used
 * to surface as a bare error the gate did not count. The line then stayed open, and every page and every caller
 * waiting on the same list sent it again, each on a new connection: eleven requests at launch instead of eight, and
 * the full lists again on every page change, against a panel that was already cutting us off.
 * A body that arrived whole but is not JSON says nothing about the line and is passed on as it is.
 */
export async function readPanelBody<T>(url: string | URL, read: () => Promise<T>): Promise<T> {
  try {
    return await read()
  } catch (error) {
    if (error instanceof SyntaxError) throw error
    throw new ProviderError(describeFailure(url.toString(), error, true), networkKind(error), false, failureDetail(error, 'body'), true)
  }
}
