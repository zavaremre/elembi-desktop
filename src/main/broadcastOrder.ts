import type { Channel, Match } from '../shared/types'
import { channelKey } from './officialSchedule'

/*
 * Which of a match's channels the play button opens (decision 2026-12-19): beIN SPORTS first whenever it
 * carries the game, as it has the Turkish commentary; then the other Turkish channels; then another
 * country's. Galatasaray on beIN SPORTS 1 and on Sport TV 4 opens beIN SPORTS 1. Within a tier the order the
 * matching gave (both sides named, live before a replay slot, better picture) stays.
 */

type BroadcastChannel = Pick<Channel, 'id' | 'name' | 'logo' | 'country'>

/** 0: Turkish beIN SPORTS, 1: another Turkish (or untagged) channel, 2: another country's channel. */
export type BroadcastTier = 0 | 1 | 2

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

/** Each match with its channels in broadcast order: the first becomes the one played, the rest alternatives. */
export function preferBroadcasts(matches: readonly Match[], channels: readonly BroadcastChannel[]): Match[] {
  const byId = new Map(channels.map((channel) => [channel.id, channel]))
  const tierOf = (id: number, name: string): BroadcastTier => {
    const channel = byId.get(id)
    return broadcastTier(channel?.name ?? name, channel?.country ?? null)
  }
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
