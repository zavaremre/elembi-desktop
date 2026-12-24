import { spawn, type ChildProcess } from 'node:child_process'
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { LOCAL_CLOCK_START_S } from '../shared/localClock'
import type { AudioTrackInfo, MediaProbe, SubtitleTrackInfo } from '../shared/types'
import { t } from './i18n'
import { closeStream, connectionFree, pause, REOPEN_PAUSE_MS } from './streamConnection'
import { isMomentary, streamFailure, streamFailureText, technicalDetail, type StreamFailure } from './streamFailure'
import { streamInputArgs } from './userAgent'
import { languageKey } from '../shared/i18n/languages'

/*
 * Where the installers put it, for the builds that carry no ffmpeg of their
 * own, because PATH is not the same question.
 *
 * A window opened from Finder or the Dock inherits launchd's environment, not
 * a shell's: on this machine `launchctl getenv PATH` is empty, so the app sees
 * /usr/bin:/bin:/usr/sbin:/sbin and Homebrew's /opt/homebrew/bin is nowhere in
 * it. ffmpeg was installed and the app still reported it missing — which it
 * then told the viewer as "this file carries one audio track", about a file
 * nothing had read. Running from a terminal hid it, since that PATH is a
 * shell's.
 *
 * PATH stays the last resort rather than the first, so a build someone put
 * ahead of these on purpose still wins.
 */
const SEARCH_DIRS: Record<string, string[]> = {
  darwin: ['/opt/homebrew/bin', '/usr/local/bin', '/opt/local/bin'],
  linux: ['/usr/bin', '/usr/local/bin', '/snap/bin', '/var/lib/flatpak/exports/bin'],
  win32: [
    join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WinGet', 'Links'),
    join(process.env.ProgramData ?? '', 'chocolatey', 'bin'),
    'C:\\ffmpeg\\bin'
  ]
}

/*
 * macOS and Windows carry their own, put here by scripts/prepare-ffmpeg.mjs and
 * copied in by electron-builder. It comes first so a packaged app runs the
 * build it was tested against, and so nothing depends on what the viewer has.
 *
 * Linux ships none — the .deb depends on the distribution's ffmpeg — and in
 * development there is no extraResources, so both fall through to the search
 * below. That is also what keeps this honest: the lookup still has to work.
 */
function bundled(exe: string): string | null {
  const full = join(process.resourcesPath, 'ffmpeg', exe)
  return existsSync(full) ? full : null
}

function locate(name: string): string {
  const exe = process.platform === 'win32' ? `${name}.exe` : name
  const ours = bundled(exe)
  if (ours) return ours
  for (const dir of SEARCH_DIRS[process.platform] ?? []) {
    if (!dir) continue
    const full = join(dir, exe)
    if (existsSync(full)) return full
  }
  return name
}

export const FFMPEG = locate('ffmpeg')
const FFPROBE = locate('ffprobe')
const PROBE_TIMEOUT_MS = 20_000

/** Chromium decodes none of AC-3, E-AC-3, DTS or TrueHD. */
const PLAYABLE_AUDIO = new Set(['aac', 'mp3', 'opus', 'vorbis', 'flac'])

/*
 * Text subtitle codecs, the ones ffmpeg can turn into WebVTT. The bitmap formats
 * — PGS, VobSub, DVB — are pictures of words and would need OCR, so they are
 * listed but never offered.
 */
const TEXT_SUBTITLES = new Set(['subrip', 'ass', 'ssa', 'mov_text', 'webvtt', 'text', 'subviewer', 'microdvd'])


function run(command: string, args: string[], timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      reject(new Error(t('ffmpeg.timeout', { command })))
    }, timeoutMs)
    child.stdout.on('data', (chunk: Buffer) => (out += chunk.toString()))
    child.stderr.on('data', (chunk: Buffer) => (err += chunk.toString()))
    child.on('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve(out)
      else reject(new Error(err.trim().split('\n').pop() ?? t('ffmpeg.exited', { command, code: String(code) })))
    })
  })
}

let availability: boolean | null = null

export async function available(): Promise<boolean> {
  if (availability !== null) return availability
  try {
    await run(FFMPEG, ['-version'], 5000)
    availability = true
  } catch {
    availability = false
  }
  return availability
}

interface RawStream {
  index: number
  codec_type?: string
  codec_name?: string
  pix_fmt?: string
  channels?: number
  tags?: { language?: string; title?: string }
  disposition?: Record<string, number>
}


/** Reads the real track list, which the provider API only half reports. */
export async function probe(url: string): Promise<MediaProbe> {
  await connectionFree()
  const text = await run(
    FFPROBE,
    ['-v', 'error', ...streamInputArgs(url), '-print_format', 'json', '-show_format', '-show_streams', url],
    PROBE_TIMEOUT_MS
  )
  const data = JSON.parse(text) as { streams?: RawStream[]; format?: { duration?: string; format_name?: string } }
  const streams = data.streams ?? []

  const audio: AudioTrackInfo[] = streams
    .filter((stream) => stream.codec_type === 'audio')
    .map((stream, order) => ({
      /* ffmpeg's -map uses the per-type order, not the global stream index. */
      order,
      language: stream.tags?.language ?? null,
      title: stream.tags?.title ?? null,
      codec: stream.codec_name ?? 'bilinmiyor',
      channels: stream.channels ?? 0,
      playable: PLAYABLE_AUDIO.has(stream.codec_name ?? '')
    }))

  /*
   * Measured in Electron 35: an MP4 seeks in about a second, while a direct
   * Matroska seek never completes because Chromium hunts for the index. So the
   * pipe is used for every container except MP4, where it would only add delay.
   */
  const subtitles: SubtitleTrackInfo[] = streams
    .filter((stream) => stream.codec_type === 'subtitle')
    .map((stream, order) => ({
      order,
      language: stream.tags?.language ?? null,
      title: stream.tags?.title ?? null,
      codec: stream.codec_name ?? 'bilinmiyor',
      text: TEXT_SUBTITLES.has(stream.codec_name ?? '')
    }))

  const picture = streams.find((stream) => stream.codec_type === 'video')

  const format = data.format?.format_name ?? ''
  const seekable = /mp4|mov|m4a/.test(format)
  const unplayableAudio = audio.length > 0 && !audio.some((track) => track.playable)

  return {
    duration: Number(data.format?.duration ?? 0) || 0,
    video: picture ? { codec: picture.codec_name ?? '', pixFmt: picture.pix_fmt ?? null } : null,
    audio,
    subtitles,
    needsRemux: !seekable || audio.length > 1 || unplayableAudio
  }
}

/* ── loopback server ──────────────────────────── */

let server: Server | null = null
let port = 0


async function ensureServer(): Promise<number> {
  if (server && port) return port

  server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    /*
     * The session id is the secret: 64 random bits, valid only while the session
     * lives. A query token cannot be used because hls.js resolves segment URLs
     * against the playlist path and drops the query string.
     */
    const headers = {
      'Cache-Control': 'no-store',
      /* Without this a Web Audio tap on the element would output silence. */
      'Access-Control-Allow-Origin': '*'
    }

    const match = /^\/hls\/([a-f0-9]+)\/([A-Za-z0-9._]+)$/.exec(url.pathname)
    const file = match ? hlsFile(match[1], match[2]) : null
    if (!file) {
      res.writeHead(404).end()
      return
    }

    /*
     * ffmpeg labels the subtitle group "subtitle_0" and names no language, so the
     * master playlist is rewritten on the way out. It is four lines of text and
     * the player reads it once.
     */
    if (match![2] === 'master.m3u8') {
      res.writeHead(200, { ...headers, 'Content-Type': file.type }).end(labelledMaster(file.path))
      return
    }

    res.writeHead(200, { ...headers, 'Content-Type': file.type })
    createReadStream(file.path).pipe(res)
  })

  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  port = typeof address === 'object' && address ? address.port : 0
  return port
}

/* ── on-demand HLS session ────────────────────── */

const SEGMENT_SECONDS = 6
/** For one place asked for, every try at it included. */
const PLAYLIST_WAIT_MS = 25_000
const PLAYLIST_POLL_MS = 120
/**
 * A stream reopened at another place is now and then refused for a moment: the panel still counts the connection just
 * closed, or its server stumbles. Asked again after these pauses, and no more than that.
 */
const RETRY_PAUSES_MS = [1500, 3000]
/** ffmpeg goes on writing warnings for as long as a film runs. */
const KEPT_OUTPUT = 4000

interface HlsSession {
  id: string
  dir: string
  child: ChildProcess
  /** The one embedded track carried inside this session's stream. */
  subtitle: SubtitleTrackInfo | null
  /** The player was given its playlist. */
  isServing: boolean
  isOver: boolean
  /** ffmpeg itself could not be started. */
  hasNotRun: boolean
  /** The end of what ffmpeg wrote: the reason, when it fails. */
  output: string
}

let session: HlsSession | null = null
/**
 * The session being replaced. Its ffmpeg is already gone — the subscription
 * allows a single connection — but its segments stay readable so the element can
 * play on while the replacement starts. Measured: a restart needs 3.1–4.3s, and
 * deleting these straight away was what cut the sound for exactly that long.
 */
let retiring: HlsSession | null = null
/** Goes up with every start and stop: a start that is no longer the newest gives way. */
let turns = 0

/**
 * The subtitle travels inside the HLS output rather than beside it.
 *
 * This is the whole point: ffmpeg normalises each output against its own first
 * packet, and those differ, so a sidecar file needed its own correction and the
 * correction kept being wrong. In one output the player aligns subtitles the
 * same way it aligns audio, and no arithmetic of ours is involved. It is also
 * why mpv and VLC never had this problem: they keep one clock. -copyts was the
 * wrong answer and a trap besides — it is global, so it silently moved video and
 * audio too.
 *
 * One clock needs -muxdelay 0. The MPEG-TS muxer otherwise stamps the picture
 * 1.4s late to leave a decoder time to fill, the WebVTT muxer knows nothing of
 * it, and every line was drawn 1.4s before its words.
 *
 * ffmpeg's webvtt muxer takes one stream per group, so one language is carried
 * at a time and switching restarts the session, as changing audio track does.
 */
export function hlsArgs(
  src: string,
  audioOrder: number,
  start: number,
  dir: string,
  subtitle: SubtitleTrackInfo | null
): string[] {
  return [
    '-nostdin',
    /* At "error" a refused stream is only "5XX"; the number the server gave is a warning. */
    '-v', 'warning',
    /*
     * Without this the audio is trimmed to the requested position while the video
     * falls back to the preceding keyframe. Measured: audio arrived 6.187s after
     * the first frame, which is the silence heard after every seek. With it, 0.020s.
     */
    '-noaccurate_seek',
    ...(start > 0 ? ['-ss', String(start)] : []),
    ...streamInputArgs(src),
    '-i', src,
    '-map', '0:v:0',
    '-map', `0:a:${audioOrder}`,
    ...(subtitle ? ['-map', `0:s:${subtitle.order}`] : []),
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ac', '2',
    ...(subtitle ? ['-c:s', 'webvtt'] : []),
    '-af', 'aresample=async=1:min_hard_comp=0.100',
    '-muxdelay', '0',
    '-output_ts_offset', String(LOCAL_CLOCK_START_S),
    '-f', 'hls',
    '-hls_time', String(SEGMENT_SECONDS),
    '-hls_list_size', '0',
    '-hls_playlist_type', 'event',
    '-hls_flags', 'independent_segments+temp_file',
    /* Named the same way with or without a subtitle, so one path serves both. */
    '-var_stream_map', subtitle ? 'v:0,a:0,s:0,sgroup:subs,name:main' : 'v:0,a:0,name:main',
    '-master_pl_name', 'master.m3u8',
    '-hls_segment_filename', join(dir, 'v%v_seg%05d.ts'),
    join(dir, 'v%v.m3u8')
  ]
}

function discard(dead: Pick<HlsSession, 'dir'> | null): void {
  if (!dead) return
  try {
    rmSync(dead.dir, { recursive: true, force: true })
  } catch {
    /* A temp directory that will not go is the OS's problem, not ours. */
  }
}

/**
 * Ends the running session's ffmpeg. The files the player is reading stay for the moment; those of a session that was
 * replaced before it could serve go at once, so the older ones the player still has are not lost to it.
 */
function retire(): void {
  if (!session) return
  closeStream(session.child)
  if (session.isServing) {
    discard(retiring)
    retiring = session
  } else discard(session)
  session = null
}

export function stopHls(): void {
  turns++
  retire()
  discard(retiring)
  retiring = null
}

/** Null when ffmpeg cannot even be tried: no room for its files, or no process to be had. */
function openSession(
  src: string,
  audioOrder: number,
  start: number,
  subtitle: SubtitleTrackInfo | null
): HlsSession | null {
  const id = randomBytes(8).toString('hex')
  const dir = join(tmpdir(), `elembi-hls-${id}`)
  try {
    mkdirSync(dir, { recursive: true })
    const child = spawn(FFMPEG, hlsArgs(src, audioOrder, start, dir, subtitle), { stdio: ['ignore', 'ignore', 'pipe'] })
    const opened: HlsSession = { id, dir, child, subtitle, isServing: false, isOver: false, hasNotRun: false, output: '' }
    child.on('error', () => {
      opened.hasNotRun = child.pid === undefined
    })
    /* Not 'exit': the reason may still be on its way through the pipe then. */
    child.on('close', () => {
      opened.isOver = true
    })
    child.stderr.on('data', (chunk: Buffer) => {
      opened.output = (opened.output + chunk.toString()).slice(-KEPT_OUTPUT)
    })
    return opened
  } catch (error) {
    console.warn('[stream] ffmpeg could not be started:', technicalDetail(String(error), src))
    discard({ dir })
    return null
  }
}

/** Waits for the session's first segment. Null once it is there, the reason when it never comes. */
async function untilReady(opened: HlsSession, checkTurn: () => void, deadline: number): Promise<StreamFailure | null> {
  const playlist = join(opened.dir, 'vmain.m3u8')
  while (Date.now() < deadline) {
    checkTurn()
    if (existsSync(playlist) && readFileSync(playlist, 'utf8').includes('#EXTINF')) return null
    if (opened.hasNotRun) return 'notRun'
    if (opened.isOver) return streamFailure(opened.output)
    await pause(PLAYLIST_POLL_MS)
  }
  return 'timeout'
}

/**
 * Writes a growing HLS playlist to a temp directory. Unlike a single pipe this
 * gives the player real segment durations, so seeking inside what has already
 * been produced is instant and exact instead of restarting ffmpeg.
 *
 * The stream before it has to be off the line first. The short wait also gathers
 * quick seeks: only the last place asked for opens a stream.
 */
export async function startHls(
  src: string,
  audioOrder: number,
  start: number,
  subtitle: SubtitleTrackInfo | null = null
): Promise<string> {
  const turn = ++turns
  const checkTurn = (): void => {
    if (turn !== turns) throw new Error('AbortError: session replaced')
  }
  const isReopening = session !== null || retiring !== null
  retire()
  await Promise.all([connectionFree(), isReopening ? pause(REOPEN_PAUSE_MS) : undefined])
  checkTurn()

  const deadline = Date.now() + PLAYLIST_WAIT_MS
  for (let retries = 0; ; retries++) {
    const opened = openSession(src, audioOrder, start, subtitle)
    if (!opened) throw new Error(streamFailureText('notRun'))
    session = opened
    const failure = await untilReady(opened, checkTurn, deadline)
    if (!failure) {
      const port = await ensureServer()
      checkTurn()
      opened.isServing = true
      /* This session can serve itself now, so the previous files can go. */
      discard(retiring)
      retiring = null
      return `http://127.0.0.1:${port}/hls/${opened.id}/master.m3u8`
    }

    console.warn(`[stream] not opened (${failure}):`, technicalDetail(opened.output, src))
    retire()
    const wait = RETRY_PAUSES_MS[retries]
    if (!isMomentary(failure) || wait === undefined || Date.now() + wait >= deadline) {
      throw new Error(streamFailureText(failure))
    }
    await pause(wait)
    checkTurn()
  }
}


/**
 * Gives the subtitle group a name and a language the player can show, which
 * ffmpeg does not write. Falls back to the file as-is if anything looks off.
 */
function labelledMaster(path: string): string {
  const text = readFileSync(path, 'utf8')
  const track = (session ?? retiring)?.subtitle
  if (!track) return text
  /*
   * The language wins over the track's own title. These files label tracks with
   * release tags — "tr #turkseed" on the film this was built against — which is
   * noise to the viewer, so the title is only a fallback.
   */
  const key = languageKey(track.language)
  const name = track.language
    ? (key ? t(key) : track.language.toUpperCase())
    : track.title?.trim() || t('track.subtitleLabel')
  return text.replace(/^#EXT-X-MEDIA:TYPE=SUBTITLES.*$/m, (line) =>
    line
      .replace(/NAME="[^"]*"/, `NAME="${name}"`)
      .replace(/(TYPE=SUBTITLES)/, `$1${track.language ? `,LANGUAGE="${track.language}"` : ''}`)
  )
}

export function hlsFile(id: string, file: string): { path: string; type: string } | null {
  /* The retiring session is still answered, which is the whole point of it. */
  const owner = session?.id === id ? session : retiring?.id === id ? retiring : null
  if (!owner) return null
  if (!/^[A-Za-z0-9._]+$/.test(file) || file.includes('..')) return null
  const path = join(owner.dir, file)
  if (!existsSync(path)) return null
  const type = file.endsWith('.m3u8')
    ? 'application/vnd.apple.mpegurl'
    : file.endsWith('.vtt')
      ? 'text/vtt; charset=utf-8'
      : 'video/mp2t'
  return { path, type }
}
