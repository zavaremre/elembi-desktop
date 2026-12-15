import type { Channel, EpgEntry, NowNext, Progress, RecentChannel } from '@shared/types'

/** One card of the home screen's recent row: a channel played lately or a title left half-watched. */
export type RecentEntry =
  | { kind: 'channel'; key: string; at: number; channel: Channel }
  | { kind: 'progress'; key: string; at: number; progress: Progress }

/**
 * The recent row as on the phones and TVs: the last channels and the half-watched titles in one line,
 * newest first. A channel the catalogue no longer carries is left out rather than drawn without a stream.
 */
export function recentEntries(recent: RecentChannel[], channels: Channel[], progress: Progress[]): RecentEntry[] {
  const byId = new Map(channels.map((channel) => [channel.id, channel]))
  const played = recent.flatMap<RecentEntry>((row) => {
    const channel = byId.get(row.id)
    return channel ? [{ kind: 'channel', key: `live:${channel.id}`, at: row.at, channel }] : []
  })
  const watched = progress.map<RecentEntry>((row) => ({ kind: 'progress', key: row.key, at: row.updated, progress: row }))
  return [...played, ...watched].sort((a, b) => b.at - a.at)
}

/** What a channel shows at `now` and after it, read from its guide entries. */
export function nowNextAt(entries: EpgEntry[], now: number): NowNext {
  const current = entries.find((entry) => entry.start <= now && entry.stop > now) ?? null
  const next = entries.find((entry) => entry.start > now) ?? null
  const progress =
    current && current.stop > current.start ? Math.min(1, Math.max(0, (now - current.start) / (current.stop - current.start))) : 0
  return { now: current, next, progress }
}
