import { parseTitle } from '@shared/title'

export { parseStamp, retimeVtt } from '@shared/vtt'

/**
 * Key the remembered timing is stored under. Episodes of a series share one, so
 * an offset found on one episode applies to the rest; films key on their id.
 *
 * Series key on the normalised title because the two ways into an episode carry
 * different names for the same show — the provider's and TMDB's — and both
 * normalise to the same string. Measured over the 2133 series in the catalogue:
 * the title alone let 56 groups collide, the year brings that down to 4 and all
 * four are the same show listed twice. The raw name is the fallback for titles
 * that normalise to nothing, such as non-Latin ones or a bare year like "1923".
 */
export function syncKeyFor(kind: 'live' | 'vod' | 'series', id: number, title: string): string {
  if (kind !== 'series') return `${kind}:${id}`
  const parsed = parseTitle(title)
  const base = parsed.title || title.trim().toLowerCase()
  return `series:${parsed.year ? `${base}:${parsed.year}` : base}`
}

/** What a track says at a moment of its own clock, for a delay the element's `activeCues` knows nothing of. */
export function cuesAt(cues: ArrayLike<TextTrackCue> | null, seconds: number): TextTrackCue[] {
  return Array.from(cues ?? []).filter((cue) => cue.startTime <= seconds && seconds < cue.endTime)
}

/** The words of cues; only a VTTCue carries any. */
export function cueLines(cues: ArrayLike<TextTrackCue> | null): string[] {
  return Array.from(cues ?? []).flatMap((cue) => ('text' in cue && typeof cue.text === 'string' && cue.text ? [cue.text] : []))
}

/** Which way a delay goes and how far: "+0,25", "−1", and a bare "0" where there is none. */
export function signedSeconds(seconds: number, locale: string): string {
  const written = seconds.toLocaleString(locale, { signDisplay: 'exceptZero', maximumFractionDigits: 2 })
  /* A real minus: the hyphen the locales write is shorter than the plus beside it. */
  return written.replace('-', '−')
}
