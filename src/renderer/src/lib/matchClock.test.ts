import { describe, expect, it } from 'vitest'

import { makeT } from '@shared/i18n'
import { liveBadge, minuteOf } from './matchClock'

describe('the badge of a match on now', () => {
  const tr = makeT('tr')
  const en = makeT('en')

  it('adds the minute or half-time only when the feed told it', () => {
    expect(liveBadge({ minute: 67, added: false }, tr)).toBe("CANLI · 67'")
    expect(liveBadge({ minute: 90, added: true }, en)).toBe("LIVE · 90+'")
    expect(liveBadge('halftime', tr)).toBe('CANLI · İY')
    expect(liveBadge(null, tr)).toBe('CANLI')
  })

  it('does not say live for a game still to begin', () => {
    expect(liveBadge('awaited', tr)).toBe('BAŞLAMASI BEKLENİYOR')
    expect(liveBadge('awaited', en)).toBe('DUE TO START')
    expect(minuteOf('awaited')).toBeNull()
  })
})
