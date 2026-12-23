import { catalogueLanguage } from '@shared/titleTwins'
import type { Translate } from '@/i18n'
import type { Progress, VodItem } from '@shared/types'
import { languageName } from './languageName'

/** One of a title's copies as the "Sürüm" list shows it: "4K  Türkçe dublaj". */
export interface VersionRow {
  id: number
  /** The bold column at the left; null when neither the copy's name nor its category says. */
  quality: string | null
  label: string
}

export interface VersionWords {
  dub: string
  sub: string
  /** A language by its name, from a TMDB tag ("de-DE"). */
  language: (tag: string) => string | null
  /** A copy that says nothing about itself, beside copies that do. */
  standard: string
  /** The nth of copies nothing tells apart. */
  copy: (n: number) => string
}

export const versionWords = (t: Translate): VersionWords => ({
  dub: t('title.version.dub'),
  sub: t('title.version.sub'),
  language: (tag) => languageName(tag.split('-')[0], t('locale')),
  standard: t('title.version.standard'),
  copy: (n) => t('title.version.copy', { n })
})

const QUALITIES: readonly [RegExp, string][] = [
  [/\b(?:4k|uhd|2160p?)\b/i, '4K'],
  [/\b(?:fhd|full[\s-]?hd|1080[pi]?)\b/i, '1080p'],
  [/\b720p?\b/i, '720p'],
  [/\bhd\b/i, 'HD']
]

/** What a copy's own name says about its picture, else what its category says. */
export function versionQuality({ name, group }: Pick<VodItem, 'name' | 'group'>): string | null {
  for (const text of [name, group]) {
    const found = QUALITIES.find(([pattern]) => pattern.test(text))
    if (found) return found[1]
  }
  return null
}

/* "TR | Aksiyon" says where the list is sold, not what is spoken: films there are dubbed, subtitled or neither. */
const HOME_LANGUAGE = 'tr-TR'

/** What a copy is heard in: what its name says of dub or subtitles, else another language its category is kept in. */
function versionSound({ audio, group }: VodItem, words: VersionWords): string {
  if (audio) return words[audio]
  const language = catalogueLanguage(group)
  return language && language !== HOME_LANGUAGE ? (words.language(language) ?? '') : ''
}

/** What tells apart copies with the same picture and sound: the first of these that differs on every one of them. */
const TELLING: readonly ((version: VodItem) => string)[] = [
  (version) => version.name.trim(),
  (version) => (version.containerExt ?? '').toUpperCase()
]

/**
 * A title's copies by what the viewer chooses between: the picture and the sound. The provider's category is read for
 * both, never shown: "Yeni Eklenenler" beside "Aksiyon" says nothing about either copy.
 */
export function versionRows(versions: readonly VodItem[], words: VersionWords): VersionRow[] {
  const said = versions.map((version) => ({ version, quality: versionQuality(version), sound: versionSound(version, words) }))
  return said.map(({ version, quality, sound }) => {
    const alike = said.filter((other) => other.quality === quality && other.sound === sound).map((other) => other.version)
    if (alike.length === 1) return { id: version.id, quality, label: sound || (quality ? '' : words.standard) }
    const telling = TELLING.find((field) => alike.every((one) => field(one) !== '') && new Set(alike.map(field)).size === alike.length)
    const told = telling ? telling(version) : words.copy(alike.findIndex((one) => one.id === version.id) + 1)
    return { id: version.id, quality, label: [sound, told].filter(Boolean).join(' · ') }
  })
}

/** Watched this far, a film counts as seen and starts from the beginning. */
const WATCHED_SHARE = 0.95

/** How far into a film's copy the viewer is, 0 to 1. */
export function watchedShare(film: VodItem | null, progress: readonly Progress[]): number {
  const row = film ? progress.find((entry) => entry.key === `vod:${film.id}`) : undefined
  return row && row.duration > 0 ? row.position / row.duration : 0
}

/** Whether Play carries on instead of starting over. */
export function isUnfinished(share: number): boolean {
  return share > 0 && share < WATCHED_SHARE
}

/**
 * The film's copy the viewer is in the middle of, the last one watched if there are several. The lists show one card
 * for all copies, so the copy behind the card need not be the one that was being watched.
 */
export function copyLeftOff(versions: readonly VodItem[], progress: readonly Progress[]): VodItem | null {
  const watchedAt = new Map(progress.map((row) => [row.key, row.updated]))
  const at = (film: VodItem): number => watchedAt.get(`vod:${film.id}`) ?? 0
  return (
    versions
      .filter((version) => version.kind === 'vod' && isUnfinished(watchedShare(version, progress)))
      .sort((a, b) => at(b) - at(a))
      .at(0) ?? null
  )
}
