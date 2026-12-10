import { describe, expect, it } from 'vitest'
import { lineFailure } from './lineFailure'

const t = (key: string, vars?: { n?: number }): string => (vars?.n ? `${key}:${vars.n}` : key)
const NOW = 1_000_000

describe('lineFailure', () => {
  it('names a refused password and a block instead of blaming the stream', () => {
    expect(lineFailure({ state: 'badCredentials' }, t, 'stream')).toBe('line.badCredentials. line.badCredentialsBody')
    expect(lineFailure({ state: 'blocked', until: NOW + 90_000 }, t, 'stream', NOW)).toBe('line.blocked:2. line.blockedBody')
    expect(lineFailure({ state: 'unreachable', until: NOW + 1_000 }, t, 'stream', NOW)).toBe('line.unreachable:1')
  })

  it('keeps the stream’s own message when the line is fine or the check failed', () => {
    expect(lineFailure({ state: 'ok' }, t, 'stream')).toBe('stream')
    expect(lineFailure(null, t, 'stream')).toBe('stream')
    expect(lineFailure({ state: 'blocked', until: NOW }, t, 'stream', NOW)).toBe('stream')
  })
})
