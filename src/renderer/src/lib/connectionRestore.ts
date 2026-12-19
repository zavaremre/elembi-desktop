/**
 * Whether the provider connection just came back, decided from one render to the next.
 *
 * "Connection restored" used to be the provider card's own state: it showed "Sağlayıcı bağlı" whenever the card
 * mounted (every return to the home page) and after every reload of a list (loading -> loaded), so it came back
 * again and again although nothing had been wrong. It is now said only on a real change from a failed or held line
 * (or no internet) to a working one, once per change.
 */
export type ConnectionPhase = 'unknown' | 'bad' | 'good'

export interface ConnectionSnapshot {
  /** A failed request, a refused account, a held line or no internet. */
  bad: boolean
  /** Answering, with a catalogue loaded. */
  good: boolean
}

export function nextConnection(previous: ConnectionPhase, now: ConnectionSnapshot): { phase: ConnectionPhase; restored: boolean } {
  if (now.bad) return { phase: 'bad', restored: false }
  if (now.good) return { phase: 'good', restored: previous === 'bad' }
  /* Loading or nothing known yet: the last verdict stands, so a reload in between does not count as a change. */
  return { phase: previous, restored: false }
}
