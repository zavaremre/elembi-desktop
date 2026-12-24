import type { BroadcastTier, Channel, Match } from '../shared/types'
import { channelKey } from './officialSchedule'

/*
 * Which of a match's channels the play button opens (decision 2026-12-19): beIN SPORTS first whenever it
 * carries the game, as it has the Turkish commentary; then the other Turkish channels; then another
 * country's. Galatasaray on beIN SPORTS 1 and on Sport TV 4 opens beIN SPORTS 1. Within a tier the order the
 * matching gave (both sides named, live before a replay slot, better picture) stays.
 */

type BroadcastChannel = Pick<Channel, 'id' | 'name' | 'logo' | 'country'>

/**
 * A channel's tier by its name and country: "TR: beIN SPORTS 1 ᴴᴰ", "BEIN SPORTS MAX 2" and "beIN 3 FHD" are
 * beIN; "AR: beIN SPORTS 1" (or one whose category says AR) is another country's, its commentary not Turkish.
 */
export function broadcastTier(name: string, country: string | null): BroadcastTier {
  // channelKey keeps another country's code in front ("ar:beinspor"), a Turkish channel's not.
  const key = channelKey(name, country)
  if (key.includes(':')) return 2
  return key.startsWith('bein') ? 0 : 1
}

/** Tells a channel's tier by its id, or by the name a match gives it when the provider no longer lists it. */
function tierFinder(channels: readonly BroadcastChannel[]): (id: number, name: string) => BroadcastTier {
  const byId = new Map(channels.map((channel) => [channel.id, channel]))
  return (id, name) => {
    const channel = byId.get(id)
    return broadcastTier(channel?.name ?? name, channel?.country ?? null)
  }
}

/** Each replay with the tier of the channel it plays on, by which the Sport page lists them (sportBoard.ts). */
export function withReplayTiers(matches: readonly Match[], channels: readonly BroadcastChannel[]): Match[] {
  const tierOf = tierFinder(channels)
  return matches.map((match) =>
    match.tag === 'replay' || match.tag === 'highlights' ? { ...match, broadcast: tierOf(match.channelId, match.channelName) } : match
  )
}

/** Each match with its channels in broadcast order: the first becomes the one played, the rest alternatives. */
export function preferBroadcasts(matches: readonly Match[], channels: readonly BroadcastChannel[]): Match[] {
  const byId = new Map(channels.map((channel) => [channel.id, channel]))
  const tierOf = tierFinder(channels)
  return matches.map((match) => {
    const all = [{ channelId: match.channelId, channelName: match.channelName }, ...(match.alternatives ?? [])]
    if (all.length < 2) return match
    const ordered = all
      .map((entry, at) => ({ entry, at, tier: tierOf(entry.channelId, entry.channelName) }))
      .sort((a, b) => a.tier - b.tier || a.at - b.at)
    if (ordered.every((item, at) => item.at === at)) return match
    const [first, ...rest] = ordered.map((item) => item.entry)
    const lead = byId.get(first.channelId)
    return {
      ...match,
      channelId: first.channelId,
      channelName: first.channelName,
      channelLogo: first.channelId === match.channelId ? match.channelLogo : (lead?.logo ?? null),
      alternatives: rest
    }
  })
}
