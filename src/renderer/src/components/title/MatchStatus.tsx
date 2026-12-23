import { useT } from '@/i18n'
import { StatusPill } from './StatusPill'
import type { ProviderMatchState } from '@/lib/match'
import { matchText } from '@/lib/matchText'

/** Stands where a film's Play would, saying why there is none. */
export function MatchStatus({ match }: { match: ProviderMatchState }): React.JSX.Element | null {
  const text = matchText(match, useT())
  return text ? <StatusPill tone={match.kind === 'unreleased' ? 'later' : 'plain'}>{text}</StatusPill> : null
}
