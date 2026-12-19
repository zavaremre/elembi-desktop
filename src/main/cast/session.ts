import { config } from '../config'
import { t } from '../i18n'
import { heldBackError, mayAskSavedPanel } from '../line'
import { noteOwnStream } from '../lineAccount'
import { available, probe } from '../transcode'
import { Chromecast, type MediaStatus } from './chromecast'
import { discoverDevices, lanAddresses, type FoundDevice } from './discover'
import { dlna } from './dlna'
import { addressFacing, needsVideoEncode, startCastStream, type CastStream } from './stream'
import type { CastRequest, CastSearch, CastStatus } from '../../shared/types'

/** How often the TV is asked where it is; a local network answers in milliseconds. */
const POLL_MS = 1000

const IDLE: CastStatus = { state: 'idle', device: null, position: 0, duration: 0, live: false, error: null }

/** A failure already put in the viewer's words, shown as it is. */
class CastError extends Error {}

interface Active {
  device: FoundDevice
  request: CastRequest
  stream: CastStream | null
  cast: Chromecast | null
  /** Where the running stream starts in the title; the TV counts from zero. */
  offset: number
  duration: number
  encodeVideo: boolean
  /** Wall clock at the stream's start, for a TV that does not report its position. */
  since: number
  /** Whether the TV has played yet, so a DLNA "stopped" before the first frame is not the end. */
  started: boolean
  poll: NodeJS.Timeout | null
}

let devices = new Map<string, FoundDevice>()
let active: Active | null = null
let status: CastStatus = IDLE
let listener: (status: CastStatus) => void = () => undefined

export function onCastStatus(next: (status: CastStatus) => void): void {
  listener = next
}

export const castStatus = (): CastStatus => status

function publish(patch: Partial<CastStatus>): void {
  status = { ...status, ...patch }
  listener(status)
}

export async function findDevices(): Promise<CastSearch> {
  const { devices: found, denied } = await discoverDevices()
  devices = new Map(found.map((device) => [device.id, device]))
  return { devices: found.map(({ id, name, protocol, model }) => ({ id, name, protocol, model })), denied }
}

/** Artwork on the panel's own host is left out: the TV would fetch it, and the panel sees no strangers. */
function shareableImage(image: string | null | undefined): string | null {
  if (!image) return null
  try {
    const url = new URL(image)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    const saved = config().XTREAM_HOST
    const panel = saved ? new URL(/^[a-z]+:\/\//i.test(saved) ? saved : `http://${saved}`).hostname : null
    return url.hostname === panel ? null : url.toString()
  } catch {
    return null
  }
}

function endPolling(session: Active): void {
  if (session.poll) clearInterval(session.poll)
  session.poll = null
}

/** The cast is over, by the viewer or the TV; the stream and the connection go with it. */
/** Whether the running cast was noted as our own stream (src/main/lineAccount.ts). */
let castCounted = false

function finish(session: Active, patch: Partial<CastStatus>): void {
  if (active !== session) return
  active = null
  if (castCounted) noteOwnStream(false)
  castCounted = false
  endPolling(session)
  session.stream?.stop()
  session.cast?.close(null)
  publish(patch)
}

function onMediaStatus(session: Active, media: MediaStatus): void {
  if (active !== session) return
  const position = session.offset + media.currentTime
  if (media.playerState === 'IDLE') {
    if (media.idleReason === 'FINISHED') finish(session, { state: 'ended', position })
    else if (media.idleReason === 'ERROR') finish(session, { state: 'error', error: t('cast.err.load') })
    return
  }
  session.started = true
  publish({ state: media.playerState === 'PLAYING' ? 'playing' : media.playerState === 'PAUSED' ? 'paused' : 'buffering', position })
}

async function pollRenderer(session: Active, controlUrl: string): Promise<void> {
  const reply = await dlna.state(controlUrl).catch(() => null)
  if (active !== session || !reply?.state) return
  if (reply.state === 'stopped') {
    /* A TV says "stopped" while it opens the stream too; only after it has played is it the end. */
    if (session.started) finish(session, { state: 'ended' })
    return
  }
  if (reply.state === 'playing') session.started = true
  const counted = reply.position ?? (Date.now() - session.since) / 1000
  publish({ state: reply.state, position: session.offset + counted })
}

/** Starts the stream at `start` and has the TV play it; the connection to a Chromecast is kept across seeks. */
async function play(session: Active, start: number): Promise<void> {
  const { device, request } = session
  const host = addressFacing(device.address, lanAddresses())
  if (!host) throw new CastError(t('cast.err.noNetwork'))
  session.offset = start
  session.started = false
  endPolling(session)
  session.stream?.stop()
  session.stream = null

  const streaming = startCastStream({
    src: request.src,
    start,
    audioOrder: request.audioOrder,
    format: device.protocol === 'chromecast' ? 'hls' : 'ts',
    live: request.live,
    encodeVideo: session.encodeVideo,
    client: device.address,
    host
  })
  const connecting =
    device.protocol === 'chromecast' && !session.cast
      ? Chromecast.connect(device.address, device.port).then(async (cast) => {
          session.cast = cast
          cast.onStatus = (media) => onMediaStatus(session, media)
          cast.onClose = (error) => {
            if (active === session) finish(session, { state: error ? 'error' : 'idle', error: error ? t('cast.err.lost') : null })
          }
          await cast.launch()
          /* The stream failed or the viewer gave up while the TV was waking: let it go again. */
          if (active !== session) await cast.stop()
        })
      : Promise.resolve()
  const [stream] = await Promise.all([streaming, connecting.catch((error: unknown) => {
    void streaming.then((s) => s.stop()).catch(() => undefined)
    throw error
  })])
  if (active !== session) {
    stream.stop()
    return
  }
  session.stream = stream
  session.since = Date.now()
  void stream.ended.then((reason) => {
    /* A finished title is not the end on the TV, which still plays what it has; a failure is. */
    if (reason === null || active !== session || session.stream !== stream) return
    const line = mayAskSavedPanel() ? null : heldBackError().message
    finish(session, { state: 'error', error: line ?? t('cast.err.stream') })
  })

  if (device.protocol === 'chromecast' && session.cast) {
    await session.cast.load({
      url: stream.url,
      live: request.live,
      title: request.title,
      sub: request.sub,
      image: shareableImage(request.image),
      duration: session.duration > 0 ? session.duration - start : undefined
    })
    session.poll = setInterval(() => void session.cast?.poll().catch(() => undefined), POLL_MS)
  } else if (device.protocol === 'dlna') {
    await dlna.load(device.controlUrl, stream.url, request.title)
    session.poll = setInterval(() => void pollRenderer(session, device.controlUrl), POLL_MS)
  }
}

/** Sends what the player had open to a TV. Never throws: a failure is a status the player shows. */
export async function startCast(request: CastRequest): Promise<CastStatus> {
  const device = devices.get(request.deviceId)
  if (!device) return { ...IDLE, state: 'error', error: t('cast.err.gone') }
  if (active) await stopCast()
  if (!mayAskSavedPanel()) return { ...IDLE, state: 'error', error: heldBackError().message }
  if (!(await available())) return { ...IDLE, state: 'error', error: t('cast.err.noFfmpeg') }

  const session: Active = {
    device,
    request,
    stream: null,
    cast: null,
    offset: request.start,
    duration: 0,
    encodeVideo: false,
    since: Date.now(),
    started: false,
    poll: null
  }
  active = session
  status = { ...IDLE, state: 'connecting', device: device.name, position: request.start, live: request.live }
  listener(status)

  try {
    /* One look at the stream for its length and picture codec; the player's own connection is closed by now. */
    const info = await probe(request.src).catch(() => null)
    if (active !== session) return status
    session.duration = request.live ? 0 : (info?.duration ?? 0)
    session.encodeVideo = device.protocol === 'chromecast' && needsVideoEncode(info?.video ?? null)
    publish({ duration: session.duration })
    await play(session, request.live ? 0 : request.start)
    /* The TV's stream is this app's connection on the line, as the player's was. */
    if (active === session) {
      noteOwnStream(true)
      castCounted = true
    }
  } catch (error) {
    const fallback = t(device.protocol === 'chromecast' ? 'cast.err.connect' : 'cast.err.load')
    finish(session, {
      state: 'error',
      error: error instanceof CastError ? error.message : mayAskSavedPanel() ? fallback : heldBackError().message
    })
  }
  return status
}

export async function controlCast(action: 'play' | 'pause'): Promise<CastStatus> {
  const session = active
  if (!session) return status
  try {
    if (session.cast) await (action === 'play' ? session.cast.play() : session.cast.pause())
    else if (session.device.protocol === 'dlna') await (action === 'play' ? dlna.play : dlna.pause)(session.device.controlUrl)
    publish({ state: action === 'play' ? 'playing' : 'paused' })
  } catch {
    /* The next poll says what the TV is really doing. */
  }
  return status
}

/** A jump restarts the stream at the new place: the TV only has what was made from the last start. */
export async function seekCast(seconds: number): Promise<CastStatus> {
  const session = active
  if (!session || session.request.live) return status
  const target = Math.max(0, session.duration > 0 ? Math.min(seconds, session.duration - 1) : seconds)
  publish({ state: 'buffering', position: target })
  try {
    await play(session, target)
  } catch {
    finish(session, { state: 'error', error: t('cast.err.load') })
  }
  return status
}

/** Ends the cast; the TV goes back to its own screen. Returns where the title was, to go on from there. */
export async function stopCast(): Promise<CastStatus> {
  const session = active
  const position = status.position
  if (!session) {
    /* Already over (finished, failed, lost): only the status is left to clear. */
    publish({ ...IDLE, position })
    return status
  }
  if (session.cast) await session.cast.stop().catch(() => undefined)
  else if (session.device.protocol === 'dlna') await dlna.stop(session.device.controlUrl).catch(() => undefined)
  finish(session, { ...IDLE, position })
  return { ...IDLE, position }
}

/** The player's request as it arrives over IPC, checked field by field; null for anything malformed. */
export function readCastRequest(value: unknown): CastRequest | null {
  if (typeof value !== 'object' || value === null) return null
  const raw = value as Record<string, unknown>
  const text = (field: unknown): field is string => typeof field === 'string'
  if (!text(raw.deviceId) || !text(raw.src) || !text(raw.title) || typeof raw.live !== 'boolean') return null
  if (typeof raw.start !== 'number' || !Number.isFinite(raw.start) || raw.start < 0) return null
  if (!Number.isInteger(raw.audioOrder) || (raw.audioOrder as number) < 0) return null
  if (!/^https?:\/\//i.test(raw.src)) return null
  return {
    deviceId: raw.deviceId,
    src: raw.src,
    live: raw.live,
    title: raw.title,
    sub: text(raw.sub) ? raw.sub : undefined,
    image: text(raw.image) ? raw.image : null,
    start: raw.start,
    audioOrder: raw.audioOrder as number
  }
}
