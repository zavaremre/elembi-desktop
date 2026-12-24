import { app } from 'electron'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createPacedPool } from './pacedPool'
import { parseTeamBadge, teamKey, teamSearchUrl } from './teamSearch'

const HIT_TTL_MS = 30 * 24 * 3600_000
const MISS_TTL_MS = 3 * 24 * 3600_000
const TIMEOUT_MS = 10_000

/** The public key takes about thirty searches a minute. */
const searches = createPacedPool({ concurrency: 2, spacingMs: 2_000 }).asker('background')

interface CacheRow {
  badge: string | null
  at: number
}

type Cache = Record<string, CacheRow>

let cache: Cache | null = null
const file = (): string => join(app.getPath('userData'), 'team-crests.json')
/** The file before it, where every search the switched-off key refused was kept as a team without a crest. */
const oldFile = (): string => join(app.getPath('userData'), 'team-badges.json')

function read(): Cache {
  if (cache) return cache
  try {
    rmSync(oldFile(), { force: true })
    cache = existsSync(file()) ? (JSON.parse(readFileSync(file(), 'utf8')) as Cache) : {}
  } catch {
    cache = {}
  }
  return cache
}

function persist(): void {
  try {
    writeFileSync(file(), JSON.stringify(read()))
  } catch {
    /* a failed cache write must not break the sports rail */
  }
}

/** Deletes the crests: the names they were searched under came from the subscription's guide. */
export function forgetBadges(): void {
  cache = {}
  for (const path of [file(), oldFile()]) rmSync(path, { force: true })
}

/** Crests by team name: null for a team known to have none, and a name left out when it is not known yet. */
export type TeamBadges = Record<string, string | null>

/**
 * The crests already on disk. Hits and misses are both kept, because many guide names are local nicknames that
 * will never resolve and should not be searched on every refresh.
 */
export function keptBadges(names: string[]): TeamBadges {
  const kept = names.flatMap((name) => {
    const row = read()[teamKey(name)]
    return row && Date.now() - row.at < (row.badge ? HIT_TTL_MS : MISS_TTL_MS) ? [[name, row.badge] as const] : []
  })
  return Object.fromEntries(kept)
}

/** Searches not yet answered, by team: a list that changes meanwhile waits for them instead of asking again. */
const pending = new Map<string, Promise<void>>()

async function search(name: string): Promise<void> {
  try {
    const res = await fetch(teamSearchUrl(name), { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!res.ok) return
    read()[teamKey(name)] = { badge: parseTeamBadge(await res.text(), name), at: Date.now() }
    persist()
  } catch {
    /* refused, offline or unreadable: not known to have no crest, so nothing is kept and it is asked again */
  }
}

/** The crests of these teams, searched for where the disk has none; a team whose search was refused is left out. */
export async function teamBadges(names: string[]): Promise<TeamBadges> {
  const kept = keptBadges(names)
  const missing = names.filter((name) => name.trim() && !(name in kept))
  await Promise.all(
    missing.map((name) => {
      const key = teamKey(name)
      const answer = pending.get(key) ?? searches.run(() => search(name)).finally(() => pending.delete(key))
      pending.set(key, answer)
      return answer
    })
  )
  return keptBadges(names)
}
