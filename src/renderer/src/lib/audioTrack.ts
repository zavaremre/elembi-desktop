import type { Translate } from '@/i18n'
import { languageKey } from '@shared/i18n/languages'
import type { AudioTrackInfo } from '@shared/types'

/** What each number of channels is called on a film's box; other numbers are left out of the label. */
const LAYOUTS: Record<number, string> = { 1: 'Mono', 2: 'Stereo', 6: '5.1', 8: '7.1' }

/** A track as the menu names it: its language, the name the file gives it, and how many speakers it is for. */
export function audioTrackLabel(track: AudioTrackInfo, index: number, t: Translate): string {
  const key = languageKey(track.language)
  const language = key ? t(key) : track.language
  const parts = [language || t('track.audio', { n: index + 1 }), track.title, LAYOUTS[track.channels] ?? null]
  return parts.filter(Boolean).join(' · ')
}
