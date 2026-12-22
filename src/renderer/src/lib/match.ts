import type { TmdbDetail, VodItem } from '@shared/types'

import { isOnlyYear, nameVariants, parseTitle, titleKeys, type ParsedTitle } from '@shared/title'

export type ParsedName = ParsedTitle

/** The entry point used across the renderer; normalisation lives in shared/title. */
export const parseName = parseTitle

export function norm(value: string): string {
  return parseTitle(value).title
}

export { titleKeys }

const CATALOGUE_PREFIX = /^\s*\d{1,4}\s*[-.]\s*/
const COMPOUND_SPLIT = /\s+-\s+/
/** More sides than this is a list of names, not one title's two names. */
const MAX_SIDES = 3

/**
 * Provider names are often "Turkish Title - English Title" or "Turkish Title (English Title) (2026)", so each
 * name is offered as its own candidate while the year stays read from the whole name. A language mark before
 * the name ("(de) Tidewalker (2018)") or after its year ("Glasmond (2022) DE") is dropped for a candidate of its own
 * (nameVariants).
 */
export function candidateVariants(raw: string): ParsedName[] {
  const whole = parseTitle(raw)
  const parts = raw.replace(CATALOGUE_PREFIX, '').split(COMPOUND_SPLIT)
  /* The 2019 of "Night Train - 2019" is its year, not a second name. */
  const dashed = parts.length >= 2 && parts.length <= MAX_SIDES ? parts.filter((side) => !isOnlyYear(parseTitle(side))) : []
  const named = nameVariants(raw)
  const sides = [...dashed, ...(named.length <= MAX_SIDES ? named : [])]

  const variants = [whole]
  const seen = new Set([whole.title])
  for (const side of sides) {
    const parsed = parseTitle(side)
    if (parsed.tokens.length === 0 || seen.has(parsed.title)) continue
    seen.add(parsed.title)
    variants.push({ ...parsed, year: parsed.year ?? whole.year })
  }
  return variants
}

/** Nothing in the provider catalogue can match a title that has not come out. */
export function isReleased(detail: TmdbDetail): boolean {
  if (detail.kind === 'movie') return detail.status === 'Released'
  return detail.status !== 'Planned' && detail.status !== 'In Production'
}

/** What the detail page should say about the provider lookup. */
export type ProviderMatchState =
  | { kind: 'searching' }
  | { kind: 'found'; item: VodItem }
  | { kind: 'missing' }
  | { kind: 'unreleased'; status: string }
