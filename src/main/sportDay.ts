import type { Match } from '../shared/types'
import { teamIdentity } from './teamNames'

/*
 * The Sport page's day, the part the main process works out (port of elembi-mobile packages/core
 * sportDay.ts markReruns; the page's own views live in renderer lib/sportBoard.ts).
 */

/** A game shown again, or its highlights. */
export const matchReplay = (match: Match): boolean => match.tag === 'replay' || match.tag === 'highlights'

/** How long after another showing of the same game began a showing of it is the game again. */
const RERUN_AFTER_MS = 90 * 60_000
/** Past this, a showing is the game again even when the earlier slot ran on past the final whistle. */
const RERUN_LONG_AFTER_MS = 3 * 3600_000
/** A showing may begin this much before the earlier one ends and still follow it. */
const RERUN_OVERLAP_MS = 15 * 60_000

const pairOf = (match: Match): string | null => {
  const home = teamIdentity(match.home)
  const away = teamIdentity(match.away)
  return home && away ? [home, away].sort().join('|') : null
}

/**
 * The day's matches with the guide's unmarked re-runs as replays (the twin of the sports Worker's markReplays
 * for what only the provider's guide lists): a showing of two sides that another channel (or the same) began
 * showing an hour and a half before, and had finished by then or three hours before, is the game again. A
 * game the feed placed at its kick-off (verified) or a list of the games to be played names (listed) is the
 * game itself. Each replay says when the game aired where an earlier showing tells.
 */
export function markReruns(matches: readonly Match[]): Match[] {
  const byPair = new Map<string, Match[]>()
  for (const match of matches) {
    const pair = pairOf(match)
    if (!pair) continue
    const list = byPair.get(pair)
    if (list) list.push(match)
    else byPair.set(pair, [match])
  }
  return matches.map((match) => {
    const pair = pairOf(match)
    const others = pair ? (byPair.get(pair) ?? []) : []
    const earlier = others
      .filter((other) => {
        const since = match.start - other.start
        return (
          other !== match &&
          since >= RERUN_AFTER_MS &&
          (since >= RERUN_LONG_AFTER_MS || other.stop <= match.start + RERUN_OVERLAP_MS)
        )
      })
      .sort((a, b) => a.start - b.start)[0]
    if (!earlier) return match
    const airedAt = earlier.airedAt ?? earlier.start
    if (matchReplay(match)) return match.airedAt === undefined ? { ...match, airedAt } : match
    if (match.verified || match.listed) return match
    return { ...match, live: false, clock: null, tag: 'replay', airedAt }
  })
}
