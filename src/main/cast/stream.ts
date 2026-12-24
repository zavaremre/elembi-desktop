import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { closeStream, connectionFree } from '../streamConnection'
import { FFMPEG, stopHls } from '../transcode'
import { streamInputArgs } from '../userAgent'
import { DLNA_FEATURES, TS_MIME } from './upnp'
import type { MediaProbe } from '../../shared/types'

/**
 * The stream a TV plays: the computer keeps the one connection to the panel, repackages it with ffmpeg and
 * serves it on the local network. The panel sees the same single player it always did, and its address and
 * password never reach the TV.
 *
 * A Chromecast gets HLS, which its Default Media Receiver plays and seeks. A DLNA TV gets one MPEG-TS
 * stream as it is made, which every TV that plays from the network accepts; HLS on DLNA is hit and miss.
 */

export type CastFormat = 'hls' | 'ts'

export interface CastStreamOptions {
  src: string
  start: number
  audioOrder: number
  format: CastFormat
  live: boolean
  /** Re-encode the picture for a TV that cannot decode it as it comes. */
  encodeVideo: boolean
  /** The TV's address: the only one the server answers. */
  client: string
  /** The computer's address on the TV's network, put in the URL the TV is given. */
  host: string
}

export interface CastStream {
  url: string
  /** Settles when ffmpeg ends: null for a title played to its end, the reason otherwise. */
  ended: Promise<string | null>
  stop: () => void
}

const SEGMENT_SECONDS = 4
/** Segments a channel keeps on disk; the receiver stays near the newest. */
const LIVE_SEGMENTS = 8
/** Encoding the picture starts slower than copying it. */
const PLAYLIST_WAIT_MS = 40_000
const PLAYLIST_POLL_MS = 150
/** MPEG-TS is a run of fixed packets; a TV joining mid-stream must start on a packet's first byte. */
export const TS_PACKET = 188
/** Past full HD the picture is scaled down when it is re-encoded: first-generation Chromecasts stop there. */
const MAX_WIDTH = 1920

/** 8-bit 4:2:0, the only H.264 every Chromecast decodes. */
const PLAIN_PIXELS = new Set(['yuv420p', 'yuvj420p', 'nv12'])

/** Whether a Chromecast needs the picture re-encoded: anything but 8-bit H.264. */
export function needsVideoEncode(video: MediaProbe['video']): boolean {
  if (!video) return false
  return video.codec !== 'h264' || (video.pixFmt !== null && !PLAIN_PIXELS.has(video.pixFmt))
}

/** The computer's address on the same network as the TV, or null when none is. */
export function addressFacing(client: string, addresses: { address: string; netmask: string }[]): string | null {
  const number = (ip: string): number => ip.split('.').reduce((sum, part) => sum * 256 + (Number(part) & 255), 0)
  const target = number(client)
  const same = addresses.find(({ address, netmask }) => (number(address) & number(netmask)) >>> 0 === (target & number(netmask)) >>> 0)
  return same?.address ?? null
}

/** How many bytes of the next chunk to skip so a TV joining now starts on a packet boundary. */
export const packetGap = (written: number): number => (TS_PACKET - (written % TS_PACKET)) % TS_PACKET

/*
 * The H.264 encoders worth trying, in order. The bundled ffmpeg is an LGPL build, so libx264 is not in it:
 * macOS has VideoToolbox, Windows Media Foundation, and a Linux system ffmpeg usually has libx264.
 */
const ENCODERS: Record<string, string[]> = {
  darwin: ['h264_videotoolbox', 'libx264'],
  win32: ['h264_mf', 'libx264'],
  linux: ['libx264']
}

let encoderLookup: Promise<string | null> | null = null

function h264Encoder(): Promise<string | null> {
  encoderLookup ??= new Promise((resolve) => {
    const child = spawn(FFMPEG, ['-hide_banner', '-encoders'], { stdio: ['ignore', 'pipe', 'ignore'] })
    let out = ''
    child.stdout.on('data', (chunk: Buffer) => (out += chunk.toString()))
    child.on('error', () => resolve(null))
    child.on('close', () => {
      const listed = new Set([...out.matchAll(/^\s*V\S*\s+(\S+)/gm)].map((match) => match[1]))
      resolve((ENCODERS[process.platform] ?? ENCODERS.linux).find((name) => listed.has(name)) ?? null)
    })
  })
  return encoderLookup
}

function videoArgs(encoder: string | null): string[] {
  if (!encoder) return ['-c:v', 'copy']
  const common = [
    '-vf', `scale='min(${MAX_WIDTH},iw)':-2,format=${encoder === 'h264_mf' ? 'nv12' : 'yuv420p'}`,
    /* A key frame at every segment boundary, so each segment starts cleanly. */
    '-force_key_frames', `expr:gte(t,n_forced*${SEGMENT_SECONDS})`
  ]
  if (encoder === 'libx264') return ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-maxrate', '10M', '-bufsize', '20M', ...common]
  if (encoder === 'h264_videotoolbox') return ['-c:v', encoder, '-b:v', '8M', '-maxrate', '10M', '-realtime', '1', ...common]
  return ['-c:v', encoder, '-b:v', '8M', ...common]
}

export function castArgs(options: CastStreamOptions, encoder: string | null, dir: string): string[] {
  const output =
    options.format === 'hls'
      ? [
          '-f', 'hls',
          '-hls_time', String(SEGMENT_SECONDS),
          ...(options.live
            ? ['-hls_list_size', String(LIVE_SEGMENTS), '-hls_flags', 'delete_segments+independent_segments+temp_file']
            : ['-hls_list_size', '0', '-hls_playlist_type', 'event', '-hls_flags', 'independent_segments+temp_file']),
          '-hls_segment_filename', join(dir, 'seg%05d.ts'),
          join(dir, 'index.m3u8')
        ]
      : ['-f', 'mpegts', '-mpegts_flags', '+resend_headers', 'pipe:1']
  return [
    '-nostdin',
    '-v', 'error',
    ...(options.start > 0 ? ['-noaccurate_seek', '-ss', String(options.start)] : []),
    ...streamInputArgs(options.src),
    '-i', options.src,
    '-map', '0:v:0',
    /* A channel's HLS source may name its audio differently; a missing track must not stop the picture. */
    '-map', `0:a:${options.audioOrder}?`,
    ...videoArgs(options.encodeVideo && options.format === 'hls' ? encoder : null),
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ac', '2',
    '-af', 'aresample=async=1:min_hard_comp=0.100',
    ...output
  ]
}

const bare = (address: string | undefined): string => (address ?? '').replace(/^::ffff:/, '')

let running: { child: ChildProcess; server: Server; dir: string } | null = null
/** Goes up with every stop: a start that was still waiting then gives way. */
let stops = 0

export function stopCastStream(): void {
  stops++
  if (!running) return
  const { child, server, dir } = running
  running = null
  closeStream(child)
  server.closeAllConnections()
  server.close()
  try {
    rmSync(dir, { recursive: true, force: true })
  } catch {
    /* A temp directory that will not go is the OS's to clear. */
  }
}

/** Starts ffmpeg and the server the TV reads from. Replaces any earlier cast stream and the player's own. */
export async function startCastStream(options: CastStreamOptions): Promise<CastStream> {
  stopCastStream()
  const turn = stops
  /* One connection to the panel: the player's repackaging is off the line before this one opens the stream. */
  stopHls()
  await connectionFree()

  const encoder = options.encodeVideo && options.format === 'hls' ? await h264Encoder() : null
  if (turn !== stops) throw new Error('cancelled')
  const token = randomBytes(12).toString('hex')
  const dir = join(tmpdir(), `elembi-cast-${token}`)
  mkdirSync(dir, { recursive: true })

  const child = spawn(FFMPEG, castArgs(options, encoder, dir), {
    stdio: ['ignore', options.format === 'ts' ? 'pipe' : 'ignore', 'pipe']
  })
  let stderr = ''
  child.stderr?.on('data', (chunk: Buffer) => (stderr = (stderr + chunk.toString()).slice(-4000)))

  /*
   * The TV reading the transport stream right now, and how far into a packet it would join. ffmpeg's output
   * waits for it and then goes at the TV's pace: read ahead with nobody listening, a film was used up and
   * thrown away before the TV had asked for its first byte.
   */
  let viewer: { res: ServerResponse; skip: number } | null = null
  let written = 0
  const output = child.stdout
  output?.pause()
  output?.on('data', (chunk: Buffer) => {
    written += chunk.length
    if (!viewer) return
    const part = viewer.skip > 0 ? chunk.subarray(Math.min(viewer.skip, chunk.length)) : chunk
    viewer.skip = Math.max(0, viewer.skip - chunk.length)
    if (part.length > 0 && !viewer.res.write(part)) {
      output.pause()
      viewer.res.once('drain', () => output.resume())
    }
  })

  const ended = new Promise<string | null>((resolve) => {
    child.on('error', (error) => resolve(error.message))
    child.on('close', (code) => {
      viewer?.res.end()
      viewer = null
      resolve(code === 0 ? null : (stderr.trim().split('\n').pop() ?? `ffmpeg ${code}`))
    })
  })

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    /* Only the TV the stream was started for: the URL is also unguessable, but the network is shared. */
    if (bare(req.socket.remoteAddress) !== options.client) {
      res.writeHead(403).end()
      return
    }
    const match = /^\/cast\/([a-f0-9]+)\/([a-z0-9_.]+)$/i.exec(new URL(req.url ?? '/', 'http://local').pathname)
    if (!match || match[1] !== token) {
      res.writeHead(404).end()
      return
    }
    const name = match[2]
    const cors = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }

    if (options.format === 'ts') {
      if (name !== 'stream.ts') {
        res.writeHead(404).end()
        return
      }
      res.writeHead(200, { ...cors, 'Content-Type': TS_MIME, 'transferMode.dlna.org': 'Streaming', 'contentFeatures.dlna.org': DLNA_FEATURES })
      if (req.method === 'HEAD') {
        res.end()
        return
      }
      /* A TV often opens the stream twice, once to look and once to play; the newest reader gets it. */
      viewer?.res.end()
      const self = { res, skip: packetGap(written) }
      viewer = self
      output?.resume()
      res.on('close', () => {
        if (viewer !== self) return
        viewer = null
        output?.pause()
      })
      return
    }

    const path = join(dir, name)
    if (!/^(index\.m3u8|seg\d{5}\.ts)$/.test(name) || !existsSync(path)) {
      res.writeHead(404, cors).end()
      return
    }
    if (name === 'index.m3u8') {
      res.writeHead(200, { ...cors, 'Content-Type': 'application/vnd.apple.mpegurl' }).end(readFileSync(path))
      return
    }
    res.writeHead(200, { ...cors, 'Content-Type': 'video/mp2t' })
    createReadStream(path).on('error', () => res.destroy()).pipe(res)
  })

  running = { child, server, dir }
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    /* On every address, as the TV is on the network; the address check above keeps everyone else out. */
    server.listen(0, '0.0.0.0', () => resolve())
  })
  const address = server.address()
  const port = typeof address === 'object' && address ? address.port : 0
  const file = options.format === 'hls' ? 'index.m3u8' : 'stream.ts'
  const stream: CastStream = {
    url: `http://${options.host}:${port}/cast/${token}/${file}`,
    ended,
    stop: () => {
      if (running?.child === child) stopCastStream()
    }
  }

  if (options.format === 'ts') return stream

  /* HLS is handed over once the first segment is listed, or the receiver gives up on an empty playlist. */
  const playlist = join(dir, 'index.m3u8')
  const deadline = Date.now() + PLAYLIST_WAIT_MS
  while (Date.now() < deadline) {
    if (running?.child !== child) throw new Error('cancelled')
    if (existsSync(playlist) && readFileSync(playlist, 'utf8').includes('#EXTINF')) return stream
    if (child.exitCode !== null) {
      stream.stop()
      throw new Error(stderr.trim().split('\n').pop() ?? 'ffmpeg')
    }
    await new Promise((resolve) => setTimeout(resolve, PLAYLIST_POLL_MS))
  }
  stream.stop()
  throw new Error('timeout')
}
