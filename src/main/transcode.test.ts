import { describe, expect, it, vi } from 'vitest'
import { LOCAL_CLOCK_START_S } from '../shared/localClock'

vi.mock('./i18n', () => ({ t: (key: string) => key }))
/* Electron sets this and Node does not; the module looks for the ffmpeg it carries there as it loads. */
Object.defineProperty(process, 'resourcesPath', { value: '/nowhere', configurable: true })

const { hlsArgs } = await import('./transcode')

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
