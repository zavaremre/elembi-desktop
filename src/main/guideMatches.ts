import type { Channel, EpgEntry, FixtureTag } from '../shared/types'
import { detectSport, marksLive, parseFixture } from './fixtures'
import { matchClock, type GuideMatch } from './matchFixtures'
import { programmeKind } from './teamNames'

type GuideChannel = Pick<Channel, 'id' | 'name' | 'logo' | 'group' | 'epgId'>

const SPORT_RE = /spor|sport|bein|futbol|match/i
export const MATCH_WINDOW_BACK_MS = 4 * 3600_000

/**
 * The matches a guide's programmes name on the sport channels, from four hours back to [until], those
 * already over left out; on a general channel only those whose title names a competition. With [everyChannel] the channels are taken as given, sport ones or not: a
 * broadcaster's own listing puts a cup game on a general channel (officialSchedule.ts).
 */
export function readGuide(
  channels: readonly GuideChannel[],
  programmesOf: (epgId: string) => readonly EpgEntry[] | undefined,
  now: number,
  until: number,
  everyChannel = false
): GuideMatch[] {
  const from = now - MATCH_WINDOW_BACK_MS
  const found: GuideMatch[] = []
  const seen = new Set<string>()

  for (const channel of channels) {
    if (!channel.epgId) continue
    const sportChannel = everyChannel || SPORT_RE.test(channel.group) || SPORT_RE.test(channel.name)
    const list = programmesOf(channel.epgId)
    if (!list) continue

    const channelMarksLive = list.some((entry) => marksLive(entry.title))

    for (const entry of list) {
      if (entry.start < from || entry.start > until) continue
      /* Over: the channel has moved on, so there is nothing left to watch. */
      if (entry.stop <= now) continue
      /* A bare hyphen ("Barrow-Kidderminster Harriers") is read with what the description says of it. */
      const fixture =
        parseFixture(entry.title) ?? (entry.description && entry.title.includes('-') ? parseFixture(entry.title, entry.description) : null)
      if (!fixture) continue
      /*
       * A general channel's programme is a match only when its title names a sport's competition: "2. Bundesliga
       * Live - Topspiel: Hannover 96 - Hertha BSC" on NITRO, never "Mord im Revier - Ein Ruhrpott-Krimi".
       */
      if (!sportChannel && (!fixture.league || detectSport(fixture.league) === null)) continue
      const key = `${fixture.home}|${fixture.away}|${Math.round(entry.start / 60_000)}`
      if (seen.has(key)) continue
      seen.add(key)

      const onAir = entry.start <= now
      /*
       * The guide writes "CANLI" on a live broadcast's slot hours before it
       * starts, so the word says how it will be shown, not that it is on.
       * Live is when the slot is on air and is not a tape or a summary;
       * before that a live slot is only scheduled. On a channel that marks
       * its live slots, an unmarked one is a rerun.
       */
      const isRecorded = fixture.tag === 'replay' || fixture.tag === 'highlights' || (channelMarksLive && fixture.tag === 'scheduled')
      const isLive = onAir && !isRecorded
      const tag: FixtureTag = isRecorded ? (fixture.tag === 'scheduled' ? 'replay' : fixture.tag) : isLive ? 'live' : 'scheduled'
      const sport = detectSport(fixture.league ?? '', entry.title, entry.description, channel.name)
      found.push({
        known: sport !== null,
        kind: programmeKind(entry.title, entry.description),
        marked: fixture.tag === 'live',
        match: {
          channelId: channel.id,
          channelName: channel.name,
          channelLogo: channel.logo,
          league: fixture.league ?? channel.group,
          home: fixture.home,
          away: fixture.away,
          start: entry.start,
          stop: entry.stop,
          live: isLive,
          /* A match the guide does not place is taken for football, most sport channels' fare. */
          clock: isLive && (sport === 'football' || sport === null) ? matchClock(Math.floor((now - entry.start) / 60_000)) : null,
          tag,
          sport: sport ?? 'other',
          description: entry.description || null
        }
      })
    }
  }
  return found
}
