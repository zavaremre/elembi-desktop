import { config } from './config'
import { heldBackError, mayAskSavedPanel, noteAnswer, noteFailure } from './line'
import { ProviderError } from './lineHealth'

/**
 * One gate in front of every request to the provider's panel.
 *
 * The subscription has no request quota, but the panel locks an address out when
 * it sees too many requests in a minute. The dub/subtitle badge is the reason the
 * volume gets high at all: only 23 of the 8947 films name their audio, so the
 * rest each need their own lookup. The answer is not to drop the badge but to
 * spend a fixed budget per minute on it.
 *
 * A token bucket rather than a fixed delay: a small burst keeps opening a film or
 * a channel guide feeling immediate, while the refill rate holds the long-run
 * average under the ceiling.
 */
const WINDOW_MS = 60_000
const DEFAULT_PER_MINUTE = 60
/* Enough for a page of interactive work without emptying a minute's budget. */
const BURST = 8
/* Background work stops here, leaving the rest of the bucket for the viewer. */
const BACKGROUND_FLOOR = 0.5
/*
 * Even inside the burst, requests leave one at a time. Measured at launch, the
 * bucket let the login and six catalogue calls out within 20 ms, the pattern a
 * panel's bot check flags; spaced out, the same calls take about two seconds.
 */
const MIN_GAP_MS = 300

function perMinute(): number {
  const raw = Number(config().XTREAM_MAX_PER_MINUTE)
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_PER_MINUTE
}

let tokens = BURST
let lastRefill = Date.now()
let lastGrant = 0
/* One request in flight at a time: the next waits for the last one's answer, not only for its start. */
let busy = false

/*
 * When the last answer was read. The gap also runs from there: counted from the grant alone, a first request that
 * still had to open its connection reached the panel 272 ms before the next one (measured through a logging proxy),
 * under the 300 ms promised. Counted from the answer, the panel never sees two requests closer than that.
 */
let lastRelease = 0

const gapLeft = (): number => Math.max(0, Math.max(lastGrant, lastRelease) + MIN_GAP_MS - Date.now())
/** Resolvers waiting for a token, interactive ones first. */
const queue: { background: boolean; resolve: () => void }[] = []
let pump: ReturnType<typeof setTimeout> | null = null

function refill(): void {
  const now = Date.now()
  const gained = ((now - lastRefill) / WINDOW_MS) * perMinute()
  if (gained <= 0) return
  tokens = Math.min(BURST, tokens + gained)
  lastRefill = now
}

/** Milliseconds until one more request may leave: a token to exist and the gap to pass. */
function waitForToken(): number {
  const needed = 1 - tokens
  return Math.max(10, gapLeft(), Math.ceil((needed / perMinute()) * WINDOW_MS))
}

function drain(): void {
  pump = null
  refill()

  while (queue.length > 0) {
    /* Interactive first: a viewer waiting on a click outranks badge filling. */
    let index = queue.findIndex((item) => !item.background)
    if (index === -1) index = 0
    const next = queue[index]

    const floor = next.background ? BURST * BACKGROUND_FLOOR : 1
    if (busy || tokens < 1 || tokens < floor || gapLeft() > 0) break

    queue.splice(index, 1)
    tokens -= 1
    lastGrant = Date.now()
    busy = true
    next.resolve()
  }

  /* While a request is out, its release schedules the next drain; no polling meanwhile. */
  if (queue.length > 0 && pump === null && !busy) pump = setTimeout(drain, waitForToken())
}

/** Waits for a turn at the panel; the caller holds it until withProvider releases it. */
function acquire(background: boolean): Promise<void> {
  refill()
  const floor = background ? BURST * BACKGROUND_FLOOR : 1
  if (!busy && queue.length === 0 && tokens >= 1 && tokens >= floor && gapLeft() === 0) {
    tokens -= 1
    lastGrant = Date.now()
    busy = true
    return Promise.resolve()
  }
  return new Promise<void>((resolve) => {
    queue.push({ background, resolve })
    if (pump === null && !busy) pump = setTimeout(drain, waitForToken())
  })
}

export interface ProviderCall {
  /** Work nobody is waiting on, which yields to anything the viewer triggered. */
  background?: boolean
  /**
   * A subscription being checked before it is saved. The saved line's state
   * neither holds it nor learns from it: re-entering a refused password is
   * how a viewer gets out of that state.
   */
  checking?: boolean
}

function release(): void {
  busy = false
  lastRelease = Date.now()
  if (queue.length > 0 && pump === null) pump = setTimeout(drain, waitForToken())
}

/*
 * A request cut on a kept-alive socket the network had forgotten goes out again on a new connection
 * rather than being read as a drop (panelFetch.ts). Twice at most: undici can hold a second idle socket.
 */
const MAX_STALE_RETRIES = 2
const STALE = Symbol('stale')

/** One turn at the panel: waits for the gate, runs the request, and tells the line how it went. */
async function turn<T>(work: () => Promise<T>, background: boolean, checking: boolean, mayRetry: boolean): Promise<T | typeof STALE> {
  if (!checking && !mayAskSavedPanel()) throw heldBackError()
  await acquire(background)
  try {
    /* Asked again after the wait: the request ahead of this one may just have been refused. */
    if (!checking && !mayAskSavedPanel()) throw heldBackError()
    try {
      const result = await work()
      if (!checking) noteAnswer()
      return result
    } catch (error) {
      if (error instanceof ProviderError) {
        if (mayRetry && error.staleConnection) return STALE
        if (!checking) noteFailure(error.kind, error.message)
      }
      throw error
    }
  } finally {
    release()
  }
}

/**
 * Runs one request to the panel once it may be asked again, and holds the
 * panel until the answer has been read, so requests never overlap. Nothing
 * leaves while the line is held (a refused password, a block): retrying is
 * what turns one refusal into a locked address. The one exception is a
 * request cut on a stale kept-alive socket, which the panel never answered: it
 * waits its turn again (a token, 300 ms) and goes out on a new connection. Every panel call goes through here (see CLAUDE.md).
 */
export async function withProvider<T>(work: () => Promise<T>, { background = false, checking = false }: ProviderCall = {}): Promise<T> {
  for (let retries = 0; ; retries++) {
    const result = await turn(work, background, checking, retries < MAX_STALE_RETRIES)
    if (result !== STALE) return result
  }
}

/** True when the url points at the provider rather than TMDB or artwork hosts. */
export function isProviderUrl(url: string): boolean {
  const host = config().XTREAM_HOST
  if (!host) return false
  try {
    return new URL(url).host === new URL(host).host
  } catch {
    return false
  }
}

/** What the gate is doing right now, for the settings screen. */
export function providerRate(): { perMinute: number; waiting: number; tokens: number } {
  refill()
  return { perMinute: perMinute(), waiting: queue.length, tokens: Math.floor(tokens) }
}
