import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

const { spawn, line } = vi.hoisted(() => ({
  spawn: vi.fn(),
  line: { free: Promise.resolve() }
}))
vi.mock('node:child_process', () => ({ spawn }))
vi.mock('../transcode', () => ({ FFMPEG: 'ffmpeg', stopHls: vi.fn() }))
vi.mock('../streamConnection', () => ({ closeStream: vi.fn(), connectionFree: () => line.free }))

const { addressFacing, castArgs, needsVideoEncode, packetGap, startCastStream, stopCastStream } = await import('./stream')

const base = { src: 'http://panel.example/movie/u/p/1.mkv', start: 0, audioOrder: 1, live: false, encodeVideo: false, client: '192.168.1.40', host: '192.168.1.10' }

describe('the picture a Chromecast is sent', () => {
  it('is copied when it is 8-bit H.264 and re-encoded otherwise', () => {
    expect(needsVideoEncode({ codec: 'h264', pixFmt: 'yuv420p' })).toBe(false)
    expect(needsVideoEncode({ codec: 'hevc', pixFmt: 'yuv420p10le' })).toBe(true)
    expect(needsVideoEncode({ codec: 'h264', pixFmt: 'yuv420p10le' })).toBe(true)
    expect(needsVideoEncode(null)).toBe(false)
  })
})

describe('the address the TV is given', () => {
  const addresses = [
    { address: '10.8.0.2', netmask: '255.255.255.0' },
    { address: '192.168.1.10', netmask: '255.255.255.0' }
  ]

  it('is the computer’s address on the TV’s network', () => {
    expect(addressFacing('192.168.1.40', addresses)).toBe('192.168.1.10')
  })

  it('is none when no interface shares the TV’s network', () => {
    expect(addressFacing('172.16.0.5', addresses)).toBeNull()
  })
})

describe('the ffmpeg run for a TV', () => {
  it('makes HLS for a Chromecast, from the chosen place and audio track', () => {
    const args = castArgs({ ...base, format: 'hls', start: 600 }, null, '/tmp/x')
    expect(args.slice(args.indexOf('-ss'), args.indexOf('-ss') + 2)).toEqual(['-ss', '600'])
    expect(args).toContain('0:a:1?')
    expect(args.slice(args.indexOf('-c:v'), args.indexOf('-c:v') + 2)).toEqual(['-c:v', 'copy'])
    expect(args).toContain('event')
    /* join, as castArgs does: the Windows runner writes backslashes. */
    expect(args.at(-1)).toBe(join('/tmp/x', 'index.m3u8'))
  })

  it('names the app to the panel when it reads the stream', () => {
    const args = castArgs({ ...base, format: 'hls' }, null, '/tmp/x')
    const name = args.indexOf('-user_agent')
    expect(args[name + 1]).toMatch(/^Elembi\/\d+\.\d+\.\d+(-[0-9A-Za-z.]+)? \((macOS|Windows|Linux); Electron\)$/)
    expect(name).toBeLessThan(args.indexOf('-i'))
  })

  it('keeps a short window for a channel', () => {
    const args = castArgs({ ...base, format: 'hls', live: true }, null, '/tmp/x')
    expect(args).toContain('delete_segments+independent_segments+temp_file')
    expect(args).not.toContain('event')
  })

  it('re-encodes the picture with the encoder found', () => {
    const args = castArgs({ ...base, format: 'hls', encodeVideo: true }, 'h264_videotoolbox', '/tmp/x')
    expect(args.slice(args.indexOf('-c:v'), args.indexOf('-c:v') + 2)).toEqual(['-c:v', 'h264_videotoolbox'])
  })

  it('writes one transport stream for a DLNA TV, the picture copied', () => {
    const args = castArgs({ ...base, format: 'ts', encodeVideo: true }, 'h264_videotoolbox', '/tmp/x')
    expect(args.at(-1)).toBe('pipe:1')
    expect(args.slice(args.indexOf('-c:v'), args.indexOf('-c:v') + 2)).toEqual(['-c:v', 'copy'])
  })
})

describe('a TV joining the transport stream', () => {
  it('starts on the next packet boundary', () => {
    expect(packetGap(0)).toBe(0)
    expect(packetGap(188 * 3)).toBe(0)
    expect(packetGap(188 * 3 + 100)).toBe(88)
  })
})

describe('a cast stopped while it waits for the line', () => {
  it('opens no stream', async () => {
    let letGo = (): void => undefined
    line.free = new Promise((resolve) => (letGo = resolve))
    const start = startCastStream({ ...base, format: 'hls' })
    stopCastStream()
    letGo()
    await expect(start).rejects.toThrow('cancelled')
    expect(spawn).not.toHaveBeenCalled()
  })
})
