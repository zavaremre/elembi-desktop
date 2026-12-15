import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => '/tmp' } }))
vi.mock('../config', () => ({ config: () => ({ XTREAM_HOST: '' }) }))
vi.mock('../transcode', () => ({ FFMPEG: 'ffmpeg', stopHls: vi.fn(), available: vi.fn(), probe: vi.fn() }))
vi.mock('../line', () => ({ mayAskSavedPanel: () => true, heldBackError: () => new Error('held') }))
vi.mock('../i18n', () => ({ t: (key: string) => key }))

const { readCastRequest } = await import('./session')

const request = { deviceId: 'cast:1', src: 'http://panel.example/live/u/p/1.ts', live: true, title: 'TRT 1', start: 0, audioOrder: 0 }

describe('a cast request from the player', () => {
  it('is taken when every field is right', () => {
    expect(readCastRequest({ ...request, sub: 'Ulusal', image: 'https://image.tmdb.org/a.jpg' })).toEqual({
      ...request,
      sub: 'Ulusal',
      image: 'https://image.tmdb.org/a.jpg'
    })
  })

  it('is refused for a source that is not a web address, or a bad position or track', () => {
    expect(readCastRequest({ ...request, src: 'file:///etc/passwd' })).toBeNull()
    expect(readCastRequest({ ...request, start: -5 })).toBeNull()
    expect(readCastRequest({ ...request, audioOrder: 1.5 })).toBeNull()
    expect(readCastRequest(null)).toBeNull()
  })
})
