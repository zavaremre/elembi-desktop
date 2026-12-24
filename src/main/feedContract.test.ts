import { describe, expect, it } from 'vitest'

import type { Match } from '../shared/types'
import sample from './__fixtures__/feed-contract.json'
import { preferBroadcasts, withReplayTiers } from './broadcastOrder'
import { trustedGuides, withChannelCopies } from './channelGuides'
import { eventChannelMatches, withEventMatches } from './eventChannels'
import { parseFeedFixtures, settleStaleFixtures } from './fixtureFeed'
import { MATCH_WINDOW_BACK_MS, readGuide } from './guideMatches'
import { checkGuideMatches, matchFixtures, readGuideTexts } from './matchFixtures'
import { besideOfficial, officialGuide, officialMatches, parseFeedSchedule } from './officialSchedule'
import { markReruns, mergeSameGames, withCompetitions } from './sportDay'

/*
 * The sample the desktop, the mobile app's packages/core and the Android TV app all pass: a day of the sports
 * feed, a panel with its channels, and the rows the Sport page must show. Every listing the feed gives both
 * sides for is on the page, on its own channel, as the game or as a replay: it is never read again from its
 * title and never left out. The file is the same in all three, byte for byte; a row is never changed to fit.
 */

type Row = { channels: string[]; start: number; home: string; away: string; tag: string; sport?: string; airedAt?: number }

/** The Sport page's own steps (xtream.ts workOutMatches). No channel of the sample has a panel guide. */
function pageOf({ now, until, channels: provided, feed }: typeof sample): Match[] {
  const channels = trustedGuides(provided, () => false)
  const fixtures = settleStaleFixtures(parseFeedFixtures(feed), (fixture) => fixture.readAt ?? null, now)
  const official = officialGuide(parseFeedSchedule(feed), channels)
  const listed = officialMatches(official, now, until)
  const found = [...besideOfficial(readGuide(channels, () => undefined, now, until), listed), ...listed]
  const events = eventChannelMatches(channels, fixtures, now, until)
  const placing = [...channels, ...official.channels]
  const programmesOf = (epgId: string) => official.programmes.get(epgId) ?? []
  while (!readGuideTexts(fixtures, placing, programmesOf, 1000));
  const placed = matchFixtures(fixtures, placing, programmesOf, now).filter(
    (match) => match.stop > now && match.start >= now - MATCH_WINDOW_BACK_MS && match.start <= until
  )
  const checked = checkGuideMatches(found, fixtures, placed, now)
  const copied = withChannelCopies(withEventMatches([...placed, ...checked], events), channels, official.apart)
  return withReplayTiers(preferBroadcasts(mergeSameGames(withCompetitions(markReruns(copied), channels, fixtures)), channels), channels)
}

describe('the feed contract sample', () => {
  const page = pageOf(sample)
  const rows: Row[] = sample.rows

  it.each(rows)('shows $home - $away once, on $channels', (row) => {
    const hits = page.filter((match) => match.start === row.start && match.home === row.home && match.away === row.away)
    expect(hits).toHaveLength(1)
    const [match] = hits as [Match]
    const names = [match.channelName, ...(match.alternatives ?? []).map((other) => other.channelName)]
    expect(names.sort()).toEqual([...row.channels].sort())
    expect(match.tag === 'highlights' ? 'replay' : match.tag).toBe(row.tag)
    if (row.sport !== undefined) expect(match.sport).toBe(row.sport)
    if (row.airedAt !== undefined) expect(match.airedAt).toBe(row.airedAt)
  })
})
