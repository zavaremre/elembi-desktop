import type { Match } from '../shared/types'
import { channelKey } from './officialSchedule'

/**
 * Ported from the mobile app (packages/core channelGuides.ts), which is the reference for the rules.
 *
 * A panel's guide ids are its own and often wrong. On a real provider 17 of its 36 Turkish sport channels
 * with a guide carried another channel's: "BEIN SPORTS 2" and "BEIN SPORTS MAX 1" the guide of the news
 * channel 24 ("24 HD.tr", "24 TV.tr"), "BEIN SPORTS 2 FULL" Spor Smart 2's. A wrong guide shows no match
 * at best and another channel's match at worst, and the copies of a channel (HD, FHD, FULL, SD) seldom
 * all have one.
 */

type GuideChannel = { id: number; name: string; epgId: string | null; country?: string | null }

/** "24 HD.tr", "beIN SPORTS 1.tr", "SkySport4HD.de": the guide id as a channel name, its country mark off. */
const guideName = (epgId: string) => epgId.replace(/\.[a-z]{2,3}$/i, '')

/** A channel's name key without its country, for comparing it with a guide id's. */
const bareKey = (name: string, country?: string | null) => channelKey(name, country).replace(/^[a-z]+:/, '')

/**
 * The channels with a guide id that is demonstrably another channel's taken off: the id reads as the name
 * of another channel of the same provider, and as neither this channel's name nor a part of it. An id that
 * names no channel ("ANIXE HD" on SPOR SMART, an arbitrary code) is left alone: it may well be the right one.
 * [hasGuide] says whether an id has programmes at all, so a channel whose own id is empty takes a guide lent.
 */
export function trustedGuides<C extends GuideChannel>(
  channels: readonly C[],
  hasGuide: (epgId: string) => boolean = () => true
): C[] {
  const keys = new Set(channels.map((channel) => bareKey(channel.name, channel.country)))
  // A wrong guide is often the right one of the channel it names ("BEIN SPORTS 2 FULL" carries Spor Smart
  // 2's): that channel takes it when it has none of its own.
  const lent = new Map<string, string>()
  const checked = channels.map((channel) => {
    if (!channel.epgId) return channel
    const own = bareKey(channel.name, channel.country)
    const guide = bareKey(guideName(channel.epgId))
    if (!guide || !own || own.includes(guide) || guide.includes(own) || !keys.has(guide)) return channel
    if (!lent.has(guide)) lent.set(guide, channel.epgId)
    return { ...channel, epgId: null }
  })
  return checked.map((channel) => {
    const borrowed = lent.get(bareKey(channel.name, channel.country))
    if (!borrowed || (channel.epgId && hasGuide(channel.epgId))) return channel
    return { ...channel, epgId: borrowed }
  })
}

/**
 * Each match with the provider's other copies of its channel among the alternatives ("BEIN SPORTS 1 SD",
 * "beIN SPORTS 1 HD"): a copy without a guide, or with another channel's, still shows the same game. A name
 * and its numbered first channel are one channel's copies, except under the keys in [apart], where the
 * broadcasters' schedule lists them as two ("Tivibu Spor", "Tivibu Spor 1"; officialGuide).
 */
export function withChannelCopies<C extends GuideChannel>(
  matches: readonly Match[],
  channels: readonly C[],
  apart: ReadonlySet<string> = new Set()
): Match[] {
  const copyKey = (channel: C): string => {
    const key = channelKey(channel.name, channel.country)
    return apart.has(key) ? channelKey(channel.name, channel.country, true) : key
  }
  const byKey = new Map<string, C[]>()
  for (const channel of channels) {
    const key = copyKey(channel)
    const list = byKey.get(key)
    if (list) list.push(channel)
    else byKey.set(key, [channel])
  }
  const keyOf = new Map(channels.map((channel) => [channel.id, copyKey(channel)]))
  return matches.map((match) => {
    const has = new Set([match.channelId, ...(match.alternatives ?? []).map((other) => other.channelId)])
    const copies = [match.channelId, ...(match.alternatives ?? []).map((other) => other.channelId)]
      .flatMap((id) => byKey.get(keyOf.get(id) ?? '') ?? [])
      .filter((copy) => {
        if (has.has(copy.id)) return false
        has.add(copy.id)
        return true
      })
    if (!copies.length) return match
    return {
      ...match,
      alternatives: [
        ...(match.alternatives ?? []),
        ...copies.map((copy) => ({ channelId: copy.id, channelName: copy.name }))
      ]
    }
  })
}
