/**
 * Ported from elembi-mobile packages/core titleArt.ts (same tones, hash and fit).
 *
 * The colours of a title drawn without artwork (a typographic poster): one of a few dark, low-saturation
 * tones picked by a hash of the title, so a title keeps its colour on every device and every app (the
 * Kotlin twin is TitleArt.kt) and a grid of them reads calm. Each tone fades from `top` to `bottom`, close
 * to Gece Siyahı (#14161B); white text on either end is above 4.5:1 (about 11:1 at the lightest).
 */
export type TitleArtTone = { top: string; bottom: string }

export const TITLE_ART_TONES: readonly TitleArtTone[] = [
  { top: '#2A3442', bottom: '#14161B' }, // slate
  { top: '#1F3A3D', bottom: '#121719' }, // teal
  { top: '#3A2A3E', bottom: '#16141B' }, // plum
  { top: '#35372A', bottom: '#15161A' }, // olive
  { top: '#43302A', bottom: '#17151A' }, // rust
  { top: '#402632', bottom: '#17141A' }, // wine
  { top: '#2B3A4A', bottom: '#13161C' }, // steel
  { top: '#263A30', bottom: '#131719' }, // moss
  { top: '#3D3427', bottom: '#16151A' }, // umber
  { top: '#2C2D48', bottom: '#14151C' } // indigo
]

/** FNV-1a over the UTF-16 code units, 32-bit: the same number in Kotlin over String's chars. */
export function titleHash(text: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash >>> 0
}

/** The tone of a title (its cleaned, shown name), the same for the same name whatever its case. */
export function titleArtTone(title: string): TitleArtTone {
  const tone = TITLE_ART_TONES[titleHash(title.toLowerCase()) % TITLE_ART_TONES.length]
  return tone ?? { top: '#2A3442', bottom: '#14161B' }
}

/**
 * The type size of a typographic poster's title as a share of the card's width: short names large, long
 * ones smaller, so most fit in two to four lines without shrinking further.
 */
export function titleArtScale(title: string): number {
  const length = title.length
  if (length <= 10) return 0.17
  if (length <= 22) return 0.145
  if (length <= 40) return 0.125
  return 0.108
}

/** Manrope's average letter width against its size, for estimating where a line breaks. */
const AVERAGE_LETTER_WIDTH = 0.56
/** How far a title may shrink below its starting size to fit, and the step it shrinks by. */
const MIN_FIT_SCALE = 0.55
const FIT_STEP = 0.92

/** Lines a greedy word wrap takes for `title` at `size` in `width` (an estimate from the average letter). */
export function estimatedLines(title: string, size: number, width: number): number {
  const perLine = Math.max(1, Math.floor(width / (size * AVERAGE_LETTER_WIDTH)))
  let lines = 1
  let used = 0
  for (const word of title.split(/\s+/).filter(Boolean)) {
    const length = word.length
    if (used === 0) used = length
    else if (used + 1 + length <= perLine) used += 1 + length
    else {
      lines += 1
      used = length
    }
    if (length > perLine) lines += Math.ceil(length / perLine) - 1
  }
  return lines
}

/**
 * The type size at which `title` fits `maxLines` lines of `width`, from `start` down to 55 % of it: worked
 * out ahead so the line height follows the size (the platforms' own shrink-to-fit leaves the leading as it
 * was and, on tvOS, shrank far below the floor).
 */
export function fitTitleSize(title: string, start: number, width: number, maxLines: number): number {
  let size = start
  while (size > start * MIN_FIT_SCALE && estimatedLines(title, size, width) > maxLines) size *= FIT_STEP
  return Math.max(size, start * MIN_FIT_SCALE)
}
