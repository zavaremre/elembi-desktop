import { AnswerError, describeFailure, describeStatus, isRefusedAnswer, ProviderError, statusDetail, statusKind } from './httperror'
import { panelFetch, readPanelBody } from './panelFetch'
import { isProviderUrl, withProvider } from './ratelimit'

/** JSON fetcher with an in-memory TTL cache that also de-duplicates concurrent requests. */

interface Entry { at: number; ttl: number; data: unknown }

const cache = new Map<string, Entry>()
const inflight = new Map<string, Promise<unknown>>()

export function clearCache(prefix?: string): void {
  if (!prefix) return void cache.clear()
  for (const k of cache.keys()) if (k.startsWith(prefix)) cache.delete(k)
}

/** The bare login call, the only answer that speaks for the whole line rather than one title. */
function isAccountCheck(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.pathname.endsWith('/player_api.php') && !parsed.searchParams.has('action')
  } catch {
    return false
  }
}

export async function getJson<T>(
  url: string,
  opts: {
    headers?: Record<string, string>
    ttl?: number
    timeout?: number
    /** Work nobody is waiting on; yields to anything the viewer triggered. */
    background?: boolean
    /**
     * A subscription being checked before it is saved: gated as the panel even
     * before its host is saved, and kept apart from the saved line's state.
     */
    provider?: boolean
    /** Ask again even when an answer is still cached (the answer replaces it). */
    fresh?: boolean
  } = {}
): Promise<T> {
  const ttl = opts.ttl ?? 10 * 60_000
  const hit = cache.get(url)
  if (!opts.fresh && hit && Date.now() - hit.at < hit.ttl) return hit.data as T

  const running = inflight.get(url)
  if (running) return running as Promise<T>

  const task = (async () => {
    /*
     * Gated on the host rather than on a flag at each call site: the panel locks
     * out bursts, and a new call site added later would otherwise slip past.
     * TMDB is untouched.
     */
    const provider = opts.provider || isProviderUrl(url)
    const request = async (): Promise<T> => {
      /* Timed from the moment it leaves, not from when it joined the gate's queue. */
      const ctrl = new AbortController()
      const t = setTimeout(() => ctrl.abort(), opts.timeout ?? 15_000)
      try {
        let res: Pick<Response, 'ok' | 'status' | 'json'> & { discard?: () => void }
        if (provider) {
          /* Nothing coming back at all reads differently from a refusal; panelFetch names which it was. */
          res = await panelFetch(url, { headers: opts.headers, signal: ctrl.signal })
        } else {
          try {
            res = await fetch(url, { headers: opts.headers, signal: ctrl.signal })
          } catch (error) {
            throw new Error(describeFailure(url, error, false))
          }
        }
        if (!res.ok) {
          /* Nothing reads a failed answer's page; left unread, it kept the panel's one connection (panelFetch.ts). */
          res.discard?.()
          /* The viewer reads the reason; the code goes to the log (and, for the panel, the line's record). */
          const message = describeStatus(url, res.status, provider)
          const detail = statusDetail(url, res.status, provider)
          if (provider) throw new ProviderError(message, statusKind(res.status, isAccountCheck(url)), false, detail)
          console.warn(`[http] ${detail}`)
          throw new AnswerError(message, res.status)
        }
        const body: unknown = provider ? await readPanelBody(url, () => res.json()) : await res.json()
        /* A refusal dressed as an answer stops the line at once, as a 401 does. */
        if (provider && isRefusedAnswer(url, body)) throw new ProviderError(describeStatus(url, 401, true), 'auth', false, 'auth 0 in an answer')
        return body as T
      } finally {
        clearTimeout(t)
      }
    }
    try {
      const data = provider
        ? await withProvider(request, { background: opts.background, checking: Boolean(opts.provider), accountCheck: isAccountCheck(url) })
        : await request()
      /* An answer that is stale at once (ttl 0) is not kept: the catalogue's thousands of lookups would stay in memory. */
      if (ttl > 0) cache.set(url, { at: Date.now(), ttl, data })
      return data
    } finally {
      inflight.delete(url)
    }
  })()

  inflight.set(url, task)
  return task
}
