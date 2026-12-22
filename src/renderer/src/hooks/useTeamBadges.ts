import { useEffect, useState } from 'react'
import type { Match } from '@shared/types'

/** Searches are some two seconds apart, so the crests of a long list come in small groups rather than all at the end. */
const GROUP_SIZE = 4
/** The search takes about thirty names a minute; what it refused is asked for once more after that. */
const RETRY_AFTER_MS = 60_000

/** The teams the feed gives no logo for: only their crests are looked up. */
const teamsWithoutLogo = (matches: Match[]): string[] =>
  matches.flatMap((match) => [...(match.homeLogo ? [] : [match.home]), ...(match.awayLogo ? [] : [match.away])])

/** Crest URLs for the teams without a logo of their own, keyed by the name itself; they fill in as they are found. */
export function useTeamBadges(matches: Match[]): Map<string, string> {
  const [badges, setBadges] = useState<Map<string, string>>(new Map())
  const names = [...new Set(teamsWithoutLogo(matches))].sort().join('|')

  useEffect(() => {
    if (!names) return
    let alive = true
    let retry: ReturnType<typeof setTimeout> | undefined

    /* Adds what an answer holds and says which of the names it left open. */
    const take = (asked: string[], answer: Record<string, string | null>): string[] => {
      const found = Object.entries(answer).filter((entry): entry is [string, string] => Boolean(entry[1]))
      if (alive && found.length > 0) setBadges((shown) => new Map([...shown, ...found]))
      return asked.filter((name) => !(name in answer))
    }

    const search = async (missing: string[]): Promise<string[]> => {
      const open: string[] = []
      for (let from = 0; alive && from < missing.length; from += GROUP_SIZE) {
        const group = missing.slice(from, from + GROUP_SIZE)
        open.push(...take(group, await window.elembi.teams.badges(group).catch(() => ({}))))
      }
      return open
    }

    const fill = async (): Promise<void> => {
      const wanted = names.split('|')
      const refused = await search(take(wanted, await window.elembi.teams.keptBadges(wanted).catch(() => ({}))))
      if (alive && refused.length > 0) retry = setTimeout(() => void search(refused), RETRY_AFTER_MS)
    }
    void fill()

    return () => {
      alive = false
      clearTimeout(retry)
    }
  }, [names])

  return badges
}
