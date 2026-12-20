import type { VodItem } from '@shared/types'
import { copyKey } from './titleCopies'

/**
 * A title page's category row ("Disney+ Filmleri kategorisinden"): other titles from the provider category the
 * title is filed in, read from the catalogue already loaded (no TMDB request, nothing asked of the panel). Pure,
 * so the phones (packages/core) and Android TV (Kotlin) can port it line for line.
 *
 * Only a category that says something about the title makes a row. Providers also file titles by format
 * ("4K UHD"), language ("Türkçe Dublaj", "Altyazılı Filmler", "Yerli Filmler"), date ("Yeni Eklenenler",
 * "2024 Filmleri") or nothing at all ("Tüm Filmler"); those are lists of everything and make none.
 */

/*
 * A category's own label: a country or catalogue code in front ("TR | ", "TR: ", "EN - ", "[TR] ", "VOD | ") taken
 * off. Codes are capitals and a dash needs spaces around it, so "Sci-Fi" and "Suç - Gerilim" keep their words.
 */
const PREFIX = /^\s*(?:\[\s*[A-Z]{2,3}\s*\]\s*|[A-Z]{2,3}\s*[|:]\s*|[A-Z]{2,3}\s+[-–—]\s+)/u

export function categoryLabel(name: string): string {
  const label = name.replace(PREFIX, '').trim()
  return label || name.trim()
}

/*
 * Words that alone make a category a format, language, date or catch-all one. A category is meaningful when a
 * word outside these is left ("Netflix", "Aksiyon", "Korku", "Belgesel", "Marvel", "Oscar"); numbers (years,
 * counts) and single letters never count. Lower case, Turkish rules, with and without Turkish letters.
 */
const NOISE = new Set([
  /* format and quality */
  '4k', 'uhd', 'fhd', 'hd', 'sd', '480p', '720p', '1080p', '2160p', 'hdr', 'hdr10', 'dolby', 'vision', 'atmos',
  'imax', '3d', 'hevc', 'h265', 'x265', 'bluray', 'blu', 'ray', 'remux', 'web', 'dl', 'webdl', 'kalite', 'quality',
  /* language and origin */
  'türkçe', 'turkce', 'türk', 'turk', 'dublaj', 'dublajlı', 'dublajli', 'altyazı', 'altyazi', 'altyazılı',
  'altyazili', 'alt', 'yazı', 'yazi', 'yazılı', 'yazili', 'tr', 'en', 'eng', 'english', 'ingilizce', 'turkish',
  'yabancı', 'yabanci', 'yerli', 'foreign', 'local', 'domestic', 'dual', 'multi', 'orijinal', 'original', 'dil',
  'sesli', 'seslendirme', 'dub', 'dubbed', 'sub', 'subbed', 'subtitled', 'subtitles',
  /* date and novelty */
  'yeni', 'eklenen', 'eklenenler', 'son', 'güncel', 'guncel', 'new', 'latest', 'recent', 'recently', 'added',
  'arrivals', 'vizyon', 'vizyonda', 'vizyondaki', 'vizyondakiler', 'haftanın', 'haftanin', 'hafta', 'week',
  'popüler', 'populer', 'popular', 'trend', 'trending', 'top',
  /* catch-alls */
  'film', 'filmler', 'filmleri', 'filmi', 'movie', 'movies', 'vod', 'sinema', 'cinema', 'dizi', 'diziler',
  'dizileri', 'series', 'show', 'shows', 'tv', 'kategori', 'category', 'tüm', 'tum', 'bütün', 'butun', 'all',
  'hepsi', 'diğer', 'diger', 'other', 'others', 'genel', 'general', 'karışık', 'karisik', 'mix', 'mixed', 'arşiv',
  'arsiv', 'archive', 'liste', 'list', 'koleksiyon', 'koleksiyonu', 'collection',
  'collections', 'koleksiyonlar', 'koleksiyonları', 'koleksiyonlari',
  /* series of films: a box of every series, not one ("SERI FILMLER (BOXSET)") */
  'boxset', 'boxsets', 'box', 'set', 'seri', 'serisi', 'seriler', 'serileri', 'saga', 'sagas', 'trilogy', 'trilogies',
  'üçleme', 'ucleme', 'üçlemeler', 'uclemeler', 've', 'and', 'ile', 'the'
])

/** Whether a provider category says something about its titles (see NOISE): only such a category makes a row. */
export function isMeaningfulCategory(name: string): boolean {
  const words = categoryLabel(name)
    .toLocaleLowerCase('tr')
    .replace(/['’`]/g, '')
    .split(/[^\p{L}\p{N}+]+/u)
    .filter(Boolean)
  /* A capital I lower-cases to a dotless ı under Turkish rules ("SERI FILMLER" reads "serı fılmler"): the word with
     ı read as i counts too. */
  return words.some(
    (word) => word.length > 1 && !/^\d+$/.test(word) && !NOISE.has(word) && !NOISE.has(word.replace(/ı/g, 'i'))
  )
}

/** The category the row is read from: the first meaningful one among the title's copies' categories, or null. */
export function pickCategory(groups: readonly string[]): string | null {
  return groups.find((group) => group.trim() !== '' && isMeaningfulCategory(group)) ?? null
}

/**
 * The category's titles for the row, best rated first (the provider's rating, which panels copy from TMDB; then the
 * newest), one card per title (copyKey: a film's 4K and dubbed copies are one), of the same kind as the page.
 */
export function categoryTitles(pool: readonly VodItem[], category: string, kind: VodItem['kind']): VodItem[] {
  const seen = new Set<string>()
  return pool
    .filter((item) => item.kind === kind && item.group === category)
    .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.added - a.added)
    .filter((item) => {
      const key = copyKey(item)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}
