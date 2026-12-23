import type { Translate } from '@/i18n'
import type { ProviderMatchState } from './match'
import { statusText } from './titleFacts'

/** Why a title has no Play: still looked for, not out yet, or not at the provider. Null when it has one. */
export function matchText(match: ProviderMatchState, t: Translate): string | null {
  switch (match.kind) {
    case 'searching':
      return t('detail.searching')
    case 'unreleased':
      return [t('detail.notAired'), statusText(match.status, t)].filter(Boolean).join(' · ')
    case 'missing':
      return t('detail.noMatch')
    case 'found':
      return null
  }
}
