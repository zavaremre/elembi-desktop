import { EventEmitter } from 'node:events'
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LOCAL_CLOCK_START_S } from '../shared/localClock'

const { spawn } = vi.hoisted(() => ({ spawn: vi.fn() }))
vi.mock('node:child_process', () => ({ spawn }))
vi.mock('./i18n', () => ({ t: (key: string) => key }))
/* Electron sets this and Node does not; the module looks for the ffmpeg it carries there as it loads. */
Object.defineProperty(process, 'resourcesPath', { value: '/nowhere', configurable: true })

const { hlsArgs, hlsFile, startHls, stopHls } = await import('./transcode')

const SRC = 'http://panel.example/movie/u/p/1.mkv'
const SUBTITLE = { order: 2, language: 'tur', title: null, codec: 'subrip', text: true }

const after = (args: string[], flag: string): string => args[args.indexOf(flag) + 1]

describe('the ffmpeg run behind the player', () => {
  it('writes picture and subtitles on one clock', () => {
    const args = hlsArgs(SRC, 0, 2400, '/tmp/x', SUBTITLE)
    /* The muxer's own delay is added to the picture alone. */
    expect(after(args, '-muxdelay')).toBe('0')
    expect(after(args, '-output_ts_offset')).toBe(String(LOCAL_CLOCK_START_S))
    /* Both are options of the output, so they stand after the last input. */
    expect(args.indexOf('-muxdelay')).toBeGreaterThan(args.indexOf('-i'))
    expect(args.indexOf('-output_ts_offset')).toBeGreaterThan(args.indexOf('-i'))
  })

  it('carries the chosen audio and the one subtitle inside the stream', () => {
    const args = hlsArgs(SRC, 1, 2400, '/tmp/x', SUBTITLE)
    expect(after(args, '-ss')).toBe('2400')
    expect(args).toContain('0:a:1')
    expect(args).toContain('0:s:2')
    expect(after(args, '-var_stream_map')).toContain('sgroup:subs')
  })

  it('leaves the subtitle group out when none is chosen', () => {
    const args = hlsArgs(SRC, 0, 0, '/tmp/x', null)
    expect(args).not.toContain('-ss')
    expect(args).not.toContain('-c:s')
    expect(after(args, '-var_stream_map')).toBe('v:0,a:0,name:main')
  })
})

/** How long a killed ffmpeg takes to go in these tests. */
const EXIT_MS = 200
/** Longer than any wait between two tries. */
const LONG_MS = 40_000

/** One ffmpeg run: it does nothing until the test says what comes of it. */
class FakeRun extends EventEmitter {
  pid: number | undefined = 1
  exitCode: number | null = null
  signalCode: string | null = null
  stderr = new EventEmitter()
  startedAt = Date.now()
  goneAt: number | null = null
  readonly dir: string
  readonly start: number

  constructor(readonly args: string[]) {
    super()
    this.dir = dirname(args.at(-1) ?? '')
    this.start = args.includes('-ss') ? Number(after(args, '-ss')) : 0
  }

  kill = vi.fn(() => {
    setTimeout(() => {
      this.signalCode = 'SIGKILL'
      this.end()
    }, EXIT_MS)
    return true
  })

  serve(): void {
    writeFileSync(join(this.dir, 'vmain.m3u8'), '#EXTM3U\n#EXTINF:6,\nvmain_seg00000.ts\n')
  }

  fail(output: string): void {
    this.stderr.emit('data', Buffer.from(output))
    this.exitCode = 8
    this.end()
  }

  private end(): void {
    this.goneAt = Date.now()
    this.emit('exit')
    this.emit('close')
  }
}

const REFUSED_5XX = `[http @ 0x1] HTTP error 503 Service Unavailable\nError opening input file ${SRC}.\nError opening input files: Server returned 5XX Server Error reply\n`

describe('opening the stream at another place', () => {
  let runs: FakeRun[]
  /** What each run does as soon as it is started; the last one stands for all that follow. */
  let outcomes: ((run: FakeRun) => void)[]
  let logged: ReturnType<typeof vi.spyOn>

  const serve = (run: FakeRun): void => run.serve()
  const refuse = (output: string) => (run: FakeRun): void => void setTimeout(() => run.fail(output), 50)

  /** Lets time pass; the loopback server needs the real event loop in between. */
  async function pass(ms: number): Promise<void> {
    const STEP_MS = 50
    for (let gone = 0; gone < ms; gone += STEP_MS) {
      await vi.advanceTimersByTimeAsync(STEP_MS)
      await new Promise((resolve) => setImmediate(resolve))
    }
  }

  /** The address the player is given, or the message it is shown. */
  function open(start: number): { answer: string | null } {
    const opening: { answer: string | null } = { answer: null }
    startHls(SRC, 0, start).then(
      (url) => (opening.answer = url),
      (error: Error) => (opening.answer = error.message)
    )
    return opening
  }

  const idOf = (address: string | null): string => /hls\/([a-f0-9]+)\//.exec(address ?? '')?.[1] ?? ''

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    runs = []
    outcomes = [serve]
    logged = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    spawn.mockImplementation((_command: string, args: string[]) => {
      const run = new FakeRun(args)
      const outcome = outcomes[Math.min(runs.length, outcomes.length - 1)]
      runs.push(run)
      outcome(run)
      return run
    })
  })

  afterEach(async () => {
    stopHls()
    await pass(3000)
    vi.useRealTimers()
    vi.restoreAllMocks()
    spawn.mockReset()
  })

  it('opens the first stream at once', async () => {
    const opening = open(0)
    await pass(200)
    expect(opening.answer).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/hls\/[a-f0-9]{16}\/master\.m3u8$/)
    expect(runs).toHaveLength(1)
  })

  it('leaves the line alone for a moment after the old stream has gone', async () => {
    open(0)
    await pass(200)
    open(3000)
    await pass(2000)
    expect(runs.map((run) => run.start)).toEqual([0, 3000])
    expect(runs[0].goneAt).not.toBeNull()
    expect(runs[1].startedAt - (runs[0].goneAt ?? 0)).toBeGreaterThanOrEqual(400)
  })

  it('opens one stream for quick seeks, at the last place', async () => {
    open(0)
    await pass(200)
    const first = open(600)
    await pass(100)
    const second = open(1200)
    await pass(100)
    const last = open(1800)
    await pass(2000)
    expect(runs.map((run) => run.start)).toEqual([0, 1800])
    expect(first.answer).toMatch(/AbortError/)
    expect(second.answer).toMatch(/AbortError/)
    expect(last.answer).toMatch(/master\.m3u8$/)
  })

  it('tries again after a refusal that passes', async () => {
    outcomes = [refuse(REFUSED_5XX), serve]
    const opening = open(3000)
    await pass(3000)
    expect(runs.map((run) => run.start)).toEqual([3000, 3000])
    expect(runs[1].startedAt - (runs[0].goneAt ?? 0)).toBeGreaterThanOrEqual(1500)
    expect(opening.answer).toMatch(/master\.m3u8$/)
  })

  it.each([
    ['a server error', REFUSED_5XX],
    ['a page in place of the video', 'Error opening input files: Invalid data found when processing input']
  ])('gives up on %s after the third try', async (_, output) => {
    outcomes = [refuse(output)]
    const opening = open(3000)
    await pass(LONG_MS)
    expect(runs).toHaveLength(3)
    expect(runs[2].startedAt - (runs[1].goneAt ?? 0)).toBeGreaterThanOrEqual(3000)
    expect(opening.answer).toBe('err.streamBusy')
  })

  it.each([
    ['401 Unauthorized', 'err.http.providerRefused'],
    ['403 Forbidden', 'err.http.providerRefused'],
    ['404 Not Found', 'err.streamFailed'],
    ['429 Too Many Requests', 'err.http.rateLimited']
  ])('asks once when the answer is %s', async (status, message) => {
    outcomes = [refuse(`Error opening input files: Server returned ${status}`)]
    const opening = open(3000)
    await pass(LONG_MS)
    expect(runs).toHaveLength(1)
    expect(opening.answer).toBe(message)
  })

  it('ends a stream that never starts, and does not ask for it again', async () => {
    outcomes = [() => undefined]
    const opening = open(3000)
    await pass(LONG_MS)
    expect(runs).toHaveLength(1)
    expect(runs[0].kill).toHaveBeenCalledTimes(1)
    expect(opening.answer).toBe('err.net.timeout')
  })

  it('writes the server’s number to the log and the login nowhere', async () => {
    outcomes = [refuse(REFUSED_5XX)]
    open(0)
    await pass(300)
    const line = logged.mock.calls.flat().join(' ')
    expect(line).toContain('HTTP error 503')
    expect(line).not.toContain('/u/p/')
    expect(line).not.toContain('panel.example')
  })

  it('keeps what the player is playing until the new stream can be read', async () => {
    const before = open(0)
    await pass(200)
    const playing = idOf(before.answer)
    outcomes = [serve, refuse(REFUSED_5XX), refuse(REFUSED_5XX), serve]

    open(600)
    await pass(700)
    /* A second seek while the first is still being refused. */
    const next = open(1200)
    await pass(1000)
    expect(next.answer).toBeNull()
    expect(hlsFile(playing, 'vmain.m3u8')).not.toBeNull()

    await pass(3000)
    expect(next.answer).toMatch(/master\.m3u8$/)
    expect(hlsFile(playing, 'vmain.m3u8')).toBeNull()
    expect(hlsFile(idOf(next.answer), 'vmain.m3u8')).not.toBeNull()
  })

  it('opens nothing more once the player is closed', async () => {
    outcomes = [refuse(REFUSED_5XX)]
    const opening = open(3000)
    await pass(500)
    stopHls()
    await pass(LONG_MS)
    expect(runs).toHaveLength(1)
    expect(opening.answer).toMatch(/AbortError/)
    expect(existsSync(runs[0].dir)).toBe(false)
  })

  it('says so when ffmpeg cannot be started', async () => {
    outcomes = [
      (run) => {
        run.pid = undefined
        setTimeout(() => run.emit('error', new Error('spawn ENOENT')), 0)
      }
    ]
    const missing = open(0)
    await pass(LONG_MS)
    expect(runs).toHaveLength(1)
    expect(missing.answer).toBe('err.localStart')

    outcomes = [
      () => {
        throw new Error('spawn EMFILE')
      }
    ]
    const full = open(0)
    await pass(2000)
    expect(runs).toHaveLength(2)
    expect(full.answer).toBe('err.localStart')
    expect(existsSync(runs[1].dir)).toBe(false)
  })
})
