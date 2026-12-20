import { config } from './config'
import { heldBackError, mayAskSavedPanel, noteAnswer, noteFailure, noteLoginCut } from './line'
import { isDrop, isLoginCut, ProviderError } from './lineHealth'

/**
 * One gate in front of every request to the provider's panel.
 *
 * The subscription has no request quota, but the panel locks an address out when
 * it sees too many requests in a minute, or a steady stream of them: a lookup
 * per film card (the old dub/subtitle badge) at one a second was enough for a
 * firewall to start cutting connections, so browsing no longer asks anything.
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
/* `first`: a request going out again after a drop, which must be decided before anything else leaves. */
const queue: { background: boolean; first: boolean; resolve: () => void }[] = []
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
    let index = queue.findIndex((item) => item.first)
    if (index === -1) index = queue.findIndex((item) => !item.background)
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
function acquire(background: boolean, first = false): Promise<void> {
  refill()
  const floor = background ? BURST * BACKGROUND_FLOOR : 1
  if (!busy && queue.length === 0 && tokens >= 1 && tokens >= floor && gapLeft() === 0) {
    tokens -= 1
    lastGrant = Date.now()
    busy = true
    return Promise.resolve()
  }
  return new Promise<void>((resolve) => {
    queue.push({ background, first, resolve })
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
  /**
   * The bare login call (player_api.php with no action). A cut of it is counted towards the hint that the details may
   * have changed (line.ts noteLoginCut); nothing else about the request changes.
   */
  accountCheck?: boolean
}

function release(): void {
  busy = false
  lastRelease = Date.now()
  if (queue.length > 0 && pump === null) pump = setTimeout(drain, waitForToken())
}

/*
 * A request cut on a kept-alive socket the network had forgotten goes out again on a new connection rather than
 * being read as a drop (panelFetch.ts). Once is enough: the panel gets one socket, so the next try opens a new one.
 */
const MAX_STALE_RETRIES = 1
/*
 * A drop on a new connection (reset, closed before the answer, refused) is tried once more before it counts. One
 * drop is as often the network as the panel: a Wi-Fi that is still joining after the laptop wakes, a router, a cut
 * on the way. On 2026-12-19 a single reset on the first request at launch held the line for two minutes and told the
 * viewer the provider could not be reached, while the provider saw no block at all. Only a second drop in a row,
 * on a new connection again, is recorded (and only a second record within ten minutes holds the line for 15).
 */
const MAX_DROP_RETRIES = 1
/*
 * A drop not yet confirmed by a second one. The try after it goes out before anything already queued, and any drop
 * on a new connection while it stands is the second in a row, whichever request met it: a panel that cuts everything
 * then gets two requests, not one first try per caller waiting in the queue (eight at launch, measured).
 */
const UNCONFIRMED_DROP_MS = 60_000
let unconfirmedDropAt: number | null = null
const AGAIN = Symbol('again')

interface Tries {
  stale: number
  drops: number
  /* The next turn goes out before the queue: it decides whether a drop was a blip. */
  first: boolean
}

/** One turn at the panel: waits for the gate, runs the request, and tells the line how it went. */
async function turn<T>(work: () => Promise<T>, { background = false, checking = false, accountCheck = false }: ProviderCall, tries: Tries): Promise<T | typeof AGAIN> {
  if (!checking && !mayAskSavedPanel()) throw heldBackError()
  await acquire(background, tries.first)
  tries.first = false
  try {
    /* Asked again after the wait: the request ahead of this one may just have been refused. */
    if (!checking && !mayAskSavedPanel()) throw heldBackError()
    try {
      const result = await work()
      unconfirmedDropAt = null
      if (!checking) noteAnswer()
      return result
    } catch (error) {
      if (error instanceof ProviderError) {
        /* Counted before the try again below: the first cut of a login is tried once more and never recorded otherwise. */
        if (!checking && accountCheck && isLoginCut(error)) noteLoginCut()
        if (error.staleConnection && tries.stale < MAX_STALE_RETRIES) {
          tries.stale++
          tries.first = true
          return AGAIN
        }
        const now = Date.now()
        const second = unconfirmedDropAt !== null && now - unconfirmedDropAt < UNCONFIRMED_DROP_MS
        if (isDrop(error.kind) && !second && tries.drops < MAX_DROP_RETRIES) {
          tries.drops++
          tries.first = true
          unconfirmedDropAt = now
          return AGAIN
        }
        if (isDrop(error.kind)) unconfirmedDropAt = null
        const detail = second && isDrop(error.kind) ? `${error.detail} (second try in a row)` : error.detail
        if (!checking) noteFailure(error.kind, error.message, detail)
      }
      throw error
    }
  } finally {
    release()
  }
}

/**
 * Runs one request to the panel once it may be asked again, and holds the panel until the answer has been read, so
 * requests never overlap. Nothing leaves while the line is held (a refused password, a block): retrying is what
 * turns one refusal into a locked address. Two exceptions, each at most once and each through the gate again (a
 * token, 300 ms): a request cut on a stale kept-alive socket, which the panel never answered, and a first drop on a
 * new connection, which one blip of the network causes as well. Every panel call goes through here (see CLAUDE.md).
 */
export async function withProvider<T>(work: () => Promise<T>, call: ProviderCall = {}): Promise<T> {
  const tries: Tries = { stale: 0, drops: 0, first: false }
  for (;;) {
    const result = await turn(work, call, tries)
    if (result !== AGAIN) return result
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
