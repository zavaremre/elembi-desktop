import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => '/nonexistent', getAppPath: () => '/nonexistent' }, safeStorage: {} }))
const { fromProjectEnv } = await import('./config')

describe('fromProjectEnv', () => {
  it('never takes the subscription from the project .env, where a changed password goes stale', () => {
    const values = fromProjectEnv(
      ['TMDB_LANG=tr-TR', 'XTREAM_HOST=http://panel.example:8080', 'XTREAM_USER=someone', 'XTREAM_PASS="old"', 'XTREAM_OUTPUT=hls'].join('\n')
    )
    expect(values).toEqual({ TMDB_LANG: 'tr-TR', XTREAM_OUTPUT: 'hls' })
  })

  it('reads a .env that still names a setting the app dropped', () => {
    const values = fromProjectEnv(['TMDB_LANG=tr-TR', 'EXTERNAL_PLAYER=VLC'].join('\n'))
    expect(values.TMDB_LANG).toBe('tr-TR')
  })
})
