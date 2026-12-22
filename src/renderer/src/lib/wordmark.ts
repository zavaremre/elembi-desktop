import disney from '@/assets/platforms/disney.svg'
import exxen from '@/assets/platforms/exxen.png'
import gain from '@/assets/platforms/gain.svg'
import hbomax from '@/assets/platforms/hbomax.png'
import netflix from '@/assets/platforms/netflix.svg'
import prime from '@/assets/platforms/prime.png'
import tabii from '@/assets/platforms/tabii.svg'
import tod from '@/assets/platforms/tod.svg'
import tvplus from '@/assets/platforms/tvplus.svg'
import { serviceTokens } from './platforms'

/**
 * The services' own written logos, for the card that stands for a platform.
 *
 * TMDB ships a square app icon per service, which is what the cards used to
 * wear; on a wide card those read as a sticker rather than a brand. These are
 * each service's own wordmark, taken from its own site — seven as transparent
 * SVG, two as transparent PNG where the site publishes no vector.
 *
 * This is a written-down list, and deliberately so: there is no feed that maps
 * a service to its logo artwork. It changes nothing about how a platform is
 * recognised — that still happens dynamically in platformShelves (lib/platforms.ts), against TMDB's
 * list for the region and the provider's own channel icons. A service missing
 * from here simply keeps the TMDB icon, exactly as before.
 */
export type WordmarkKey = 'netflix' | 'disney' | 'prime' | 'hbomax' | 'tod' | 'gain' | 'tabii' | 'tvplus' | 'exxen'

export interface Wordmark {
  key: WordmarkKey
  src: string
  /** Width over height, so a card can size wide and stacked marks alike. */
  ratio: number
}

interface Entry extends Wordmark {
  /** Leading words of a category that mean this service. */
  match: string[]
}

/** A service's brand ground behind its wordmark: the light stop (top-left) and the dark stop (bottom-right). */
export interface WordmarkGround {
  light: string
  dark: string
}

/**
 * Each service's own colour, drawn behind its wordmark as a diagonal light to dark gradient. The same values
 * as elembi-mobile packages/core/src/wordmark.ts; keyed by WordmarkKey, so a new service cannot be added
 * without its ground.
 */
export const WORDMARK_GROUNDS: Readonly<Record<WordmarkKey, WordmarkGround>> = {
  netflix: { light: '#141414', dark: '#000000' },
  disney: { light: '#1F4FD8', dark: '#04166B' },
  prime: { light: '#0F79D9', dark: '#00243F' },
  hbomax: { light: '#2F3BFF', dark: '#0A0F8A' },
  tod: { light: '#3B1460', dark: '#14051F' },
  tabii: { light: '#0F3D2A', dark: '#03120C' },
  gain: { light: '#2A2A2A', dark: '#0A0A0A' },
  exxen: { light: '#FFD21F', dark: '#F2B600' },
  tvplus: { light: '#1B3C8F', dark: '#081A47' }
}

/** The angle of the brand ground's gradient: light at the top-left corner, dark at the bottom-right. */
const WORDMARK_GROUND_ANGLE = 135

/** The CSS background of a service's brand ground. */
export function wordmarkGroundGradient(key: WordmarkKey): string {
  const { light, dark } = WORDMARK_GROUNDS[key]
  return `linear-gradient(${WORDMARK_GROUND_ANGLE}deg, ${light} 0%, ${dark} 100%)`
}

const WORDMARKS: Entry[] = [
  { match: ['netflix'], key: 'netflix', src: netflix, ratio: 3.7 },
  { match: ['disney', 'plus'], key: 'disney', src: disney, ratio: 1.83 },
  { match: ['amazon'], key: 'prime', src: prime, ratio: 3.28 },
  { match: ['prime', 'video'], key: 'prime', src: prime, ratio: 3.28 },
  /* blutv.com now redirects to HBO Max: the service was folded into it here. */
  { match: ['blutv'], key: 'hbomax', src: hbomax, ratio: 1.39 },
  { match: ['hbo', 'max'], key: 'hbomax', src: hbomax, ratio: 1.39 },
  { match: ['tod'], key: 'tod', src: tod, ratio: 2.43 },
  { match: ['gain'], key: 'gain', src: gain, ratio: 2.0 },
  { match: ['tabii'], key: 'tabii', src: tabii, ratio: 3.19 },
  { match: ['tv', 'plus'], key: 'tvplus', src: tvplus, ratio: 1.63 },
  { match: ['exxen'], key: 'exxen', src: exxen, ratio: 2.06 }
]

/**
 * Matched on the leading words rather than anywhere in the name, which is what
 * keeps "APPLE TV +" off the Turkish TV+ mark while "TV + SERIES" still finds it.
 */
function matches(entry: Entry, words: string[]): boolean {
  if (words.length < entry.match.length) return false
  return entry.match.every((token, at) => words[at] === token)
}

/** The wordmark for any of the categories a card stands for, if we have one. */
export function wordmarkFor(categories: string[]): Wordmark | null {
  for (const category of categories) {
    const words = serviceTokens(category)
    const hit = WORDMARKS.find((entry) => matches(entry, words))
    if (hit) return { key: hit.key, src: hit.src, ratio: hit.ratio }
  }
  return null
}

/* Past this width over height a mark starts to come down from the full height. */
const SQUARE_ENOUGH = 2.9
/* A very wide mark keeps at least this share of the height, so it never shrinks to a line. */
const MIN_SHARE = 0.52

/**
 * The height a mark of this shape gets out of `base`: a square icon wants all of it, a wide wordmark does not.
 * Scaling by the square root of the ratio gives marks of very different shapes roughly the same optical weight,
 * so a row of them reads as one set (elembi-mobile packages/core wordmark.ts, same name and numbers).
 */
export function wordmarkHeight(ratio: number, base: number): number {
  return base * Math.min(1, Math.max(MIN_SHARE, Math.sqrt(SQUARE_ENOUGH / ratio)))
}
