import { connect, type TLSSocket } from 'node:tls'
import { encodeMessage, FrameReader, type CastMessage } from './castMessage'

const NS_CONNECTION = 'urn:x-cast:com.google.cast.tp.connection'
const NS_HEARTBEAT = 'urn:x-cast:com.google.cast.tp.heartbeat'
const NS_RECEIVER = 'urn:x-cast:com.google.cast.receiver'
const NS_MEDIA = 'urn:x-cast:com.google.cast.media'
/** Google's Default Media Receiver: plays a URL with a title, no app of ours on the TV. */
const DEFAULT_RECEIVER = 'CC1AD845'
const SENDER = 'sender-elembi'
const PLATFORM = 'receiver-0'

const CONNECT_TIMEOUT_MS = 8000
/** Launching the receiver app on a TV that was asleep takes several seconds. */
const REQUEST_TIMEOUT_MS = 20_000
const HEARTBEAT_MS = 5000
/** Three missed heartbeats and the TV is gone. */
const SILENCE_MS = 3 * HEARTBEAT_MS

export type PlayerState = 'IDLE' | 'PLAYING' | 'PAUSED' | 'BUFFERING'

export interface MediaStatus {
  playerState: PlayerState
  currentTime: number
  idleReason?: 'CANCELLED' | 'INTERRUPTED' | 'FINISHED' | 'ERROR'
}

export interface LoadRequest {
  url: string
  live: boolean
  title: string
  sub?: string
  image?: string | null
  duration?: number
}

type Payload = Record<string, unknown> & { type?: string; requestId?: number }

interface Pending {
  resolve: (payload: Payload) => void
  reject: (error: Error) => void
  timer: NodeJS.Timeout
}

/** One TLS connection to a Chromecast, driving its Default Media Receiver. */
export class Chromecast {
  private reader = new FrameReader()
  private nextRequest = 1
  private pending = new Map<number, Pending>()
  private heartbeat: NodeJS.Timeout | null = null
  private lastHeard = Date.now()
  private transportId: string | null = null
  private sessionId: string | null = null
  private mediaSessionId: number | null = null
  private closed = false

  /** Media state as the TV reports it, asked for or not. */
  onStatus: (status: MediaStatus) => void = () => undefined
  /** The connection ended, or the receiver was taken over by another sender or app. */
  onClose: (error: Error | null) => void = () => undefined

  private constructor(private socket: TLSSocket) {
    socket.on('data', (chunk: Buffer) => {
      try {
        for (const message of this.reader.push(chunk)) this.receive(message)
      } catch (error) {
        this.close(error instanceof Error ? error : new Error(String(error)))
      }
    })
    socket.on('error', (error) => this.close(error))
    socket.on('close', () => this.close(null))
  }

  static connect(host: string, port: number): Promise<Chromecast> {
    return new Promise((resolve, reject) => {
      /*
       * A Chromecast presents a certificate of its own making, signed by no authority a client could check
       * offline; every Cast sender accepts it. The connection stays on the local network, and what it
       * carries is a URL on this computer, never the panel's address or password.
       */
      const socket = connect({ host, port, rejectUnauthorized: false, timeout: CONNECT_TIMEOUT_MS })
      const fail = (error: Error): void => {
        socket.destroy()
        reject(error)
      }
      socket.once('timeout', () => fail(new Error('timeout')))
      socket.once('error', fail)
      socket.once('secureConnect', () => {
        socket.setTimeout(0)
        socket.off('error', fail)
        const cast = new Chromecast(socket)
        cast.send(NS_CONNECTION, PLATFORM, { type: 'CONNECT' })
        cast.startHeartbeat()
        resolve(cast)
      })
    })
  }

  private send(namespace: string, destination: string, payload: Payload): void {
    if (this.closed) return
    this.socket.write(encodeMessage({ source: SENDER, destination, namespace, payload: JSON.stringify(payload) }))
  }

  private request(namespace: string, destination: string, payload: Payload): Promise<Payload> {
    const requestId = this.nextRequest++
    return new Promise((resolve, reject) => {
      if (this.closed) {
        reject(new Error('closed'))
        return
      }
      const timer = setTimeout(() => {
        this.pending.delete(requestId)
        reject(new Error('timeout'))
      }, REQUEST_TIMEOUT_MS)
      this.pending.set(requestId, { resolve, reject, timer })
      this.send(namespace, destination, { ...payload, requestId })
    })
  }

  private startHeartbeat(): void {
    this.heartbeat = setInterval(() => {
      if (Date.now() - this.lastHeard > SILENCE_MS) {
        this.close(new Error('silent'))
        return
      }
      this.send(NS_HEARTBEAT, PLATFORM, { type: 'PING' })
    }, HEARTBEAT_MS)
  }

  private receive(message: CastMessage): void {
    this.lastHeard = Date.now()
    let payload: Payload
    try {
      payload = JSON.parse(message.payload) as Payload
    } catch {
      return
    }
    if (message.namespace === NS_HEARTBEAT) {
      if (payload.type === 'PING') this.send(NS_HEARTBEAT, message.source, { type: 'PONG' })
      return
    }
    if (message.namespace === NS_CONNECTION && payload.type === 'CLOSE' && message.source === this.transportId) {
      this.close(new Error('closed by the receiver'))
      return
    }
    if (message.namespace === NS_RECEIVER && payload.type === 'RECEIVER_STATUS' && this.sessionId) {
      /* Another sender launched something else on the TV: this cast is over. */
      const apps = ((payload.status as { applications?: { sessionId?: string }[] } | undefined)?.applications ?? [])
      if (!apps.some((app) => app.sessionId === this.sessionId)) this.close(new Error('replaced'))
    }
    if (message.namespace === NS_MEDIA && payload.type === 'MEDIA_STATUS') {
      const status = (payload.status as (MediaStatus & { mediaSessionId?: number })[] | undefined)?.[0]
      if (status) {
        if (typeof status.mediaSessionId === 'number') this.mediaSessionId = status.mediaSessionId
        this.onStatus({ playerState: status.playerState, currentTime: Number(status.currentTime) || 0, idleReason: status.idleReason })
      }
    }
    const waiting = typeof payload.requestId === 'number' ? this.pending.get(payload.requestId) : undefined
    if (waiting) {
      clearTimeout(waiting.timer)
      this.pending.delete(payload.requestId as number)
      waiting.resolve(payload)
    }
  }

  /** Opens the Default Media Receiver on the TV, or joins it if it is already up. */
  async launch(): Promise<void> {
    const reply = await this.request(NS_RECEIVER, PLATFORM, { type: 'LAUNCH', appId: DEFAULT_RECEIVER })
    const apps = (reply.status as { applications?: { appId?: string; transportId?: string; sessionId?: string }[] } | undefined)
      ?.applications
    const app = apps?.find((entry) => entry.appId === DEFAULT_RECEIVER)
    if (!app?.transportId || !app.sessionId) throw new Error(String(reply.reason ?? reply.type ?? 'launch failed'))
    this.transportId = app.transportId
    this.sessionId = app.sessionId
    this.send(NS_CONNECTION, app.transportId, { type: 'CONNECT' })
  }

  async load(media: LoadRequest): Promise<void> {
    if (!this.transportId) throw new Error('not launched')
    const reply = await this.request(NS_MEDIA, this.transportId, {
      type: 'LOAD',
      autoplay: true,
      currentTime: 0,
      media: {
        contentId: media.url,
        contentUrl: media.url,
        contentType: 'application/x-mpegurl',
        streamType: media.live ? 'LIVE' : 'BUFFERED',
        /* The receiver otherwise guesses fMP4 for HLS and stalls on transport-stream segments. */
        hlsSegmentFormat: 'ts',
        hlsVideoSegmentFormat: 'mpeg2_ts',
        ...(media.duration ? { duration: media.duration } : {}),
        metadata: {
          metadataType: 0,
          title: media.title,
          ...(media.sub ? { subtitle: media.sub } : {}),
          ...(media.image ? { images: [{ url: media.image }] } : {})
        }
      }
    })
    if (reply.type !== 'MEDIA_STATUS') throw new Error(String(reply.reason ?? reply.type ?? 'load failed'))
  }

  private async media(type: string, extra: Payload = {}): Promise<void> {
    if (!this.transportId || this.mediaSessionId === null) return
    await this.request(NS_MEDIA, this.transportId, { type, mediaSessionId: this.mediaSessionId, ...extra })
  }

  play = (): Promise<void> => this.media('PLAY')
  pause = (): Promise<void> => this.media('PAUSE')
  /** Asks for the media state; the answer arrives through onStatus. */
  poll = (): Promise<void> => this.media('GET_STATUS')

  /** Ends the receiver app on the TV, which goes back to its own screen, and closes the connection. */
  async stop(): Promise<void> {
    if (this.sessionId && !this.closed) {
      await this.request(NS_RECEIVER, PLATFORM, { type: 'STOP', sessionId: this.sessionId }).catch(() => undefined)
    }
    this.close(null)
  }

  close(error: Error | null): void {
    if (this.closed) return
    this.closed = true
    if (this.heartbeat) clearInterval(this.heartbeat)
    for (const waiting of this.pending.values()) {
      clearTimeout(waiting.timer)
      waiting.reject(new Error('closed'))
    }
    this.pending.clear()
    this.socket.destroy()
    this.onClose(error)
  }
}
