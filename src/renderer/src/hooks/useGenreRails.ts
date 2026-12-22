import { useEffect, useMemo, useState } from 'react'
import { buildGenreRails, byRating, titleKey, type GenreRail } from '@/lib/genreRails'
import { parseTitle } from '@shared/title'
import type { TitleGroups } from '@/lib/titleGroups'
import type { Genre, TitleFacts, VodItem } from '@shared/types'

/**
 * How many of the best rated titles are matched against TMDB. The rows need
 * about twenty a genre, but the smaller genres (western, war, music) only
 * fill from deep in the list; matching all ~11k titles would keep TMDB busy
 * for minutes to fill rows nobody scrolls that far for.
 */
const CANDIDATES = 1500
/** Asked in slices, so the rows fill in as answers land instead of all at the end. */
const SLICE = 100

export interface GenreRails {
  rails: GenreRail[]
  /** Until the first slice has answered, when there is nothing to build rows from. */
  loading: boolean
  /** The TMDB poster of each title in the rows, keyed like the rows' items. */
  facts: ReadonlyMap<string, TitleFacts>
}

/** Home's genre rows, as on the TV: the provider's titles, filed by TMDB's genres. */
export function useGenreRails(
  genres: Genre[] | null,
  vod: VodItem[] | null,
  series: VodItem[] | null,
  groups: TitleGroups
): GenreRails {
  const [facts, setFacts] = useState<ReadonlyMap<string, TitleFacts>>(new Map())
  const [answered, setAnswered] = useState(false)

  /* Adult titles never: they are never sent to TMDB, whose genres file the rows (mobile 851e2df). */
  const ranked = useMemo(
    () => [...(vod ?? []), ...(series ?? [])].filter((item) => !item.adult).sort(byRating).slice(0, CANDIDATES),
    [vod, series]
  )

  useEffect(() => {
    if (ranked.length === 0) return
    let alive = true
    setAnswered(false)
    void (async () => {
      for (let start = 0; start < ranked.length && alive; start += SLICE) {
        const requests = ranked.slice(start, start + SLICE).map((item) => ({
          key: titleKey(item),
          name: item.name,
          kind: item.kind,
          year: parseTitle(item.name).year
        }))
        /* A slice that fails leaves its titles out of the rows rather than
           stopping the slices after it; the next refresh asks for it again. */
        const answer = await window.elembi.art.facts(requests).catch(() => ({}))
        if (!alive) return
        setFacts((current) => new Map([...current, ...Object.entries(answer)]))
        setAnswered(true)
      }
    })()
    return () => {
      alive = false
    }
  }, [ranked])

  const rails = useMemo(() => buildGenreRails(genres ?? [], ranked, facts, groups), [genres, ranked, facts, groups])

  return { rails, loading: ranked.length > 0 && !answered, facts }
}
