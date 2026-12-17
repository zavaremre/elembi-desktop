import type { Match } from '../shared/types'
import type { FeedFixture } from './fixtureFeed'
import type { ScheduleEntry } from './officialSchedule'
import { foldName } from './teamNames'

/*
 * Ported from the mobile app (packages/core unplacedFixtures.ts, 8fc57aa), which is the reference for the
 * rules: the Sport page lists every game of the day, those the provider has no channel for as information.
 */

/**
 * A game of the day the viewer's provider has no channel for (or no one says where it is shown): still a
 * match of the day, listed with the broadcasters the listings name, but with nothing to play.
 */
export type UnplacedFixture = {
  fixture: FeedFixture
  /** The channels the listings name for it ("TRT 1", "Sky Sports Main Event"), none when nobody says. */
  broadcasters: string[]
}

/** How far a listing's start may be from the fixture's kick-off to be that game (a slot opens early). */
const LISTING_SLACK_MS = 30 * 60_000
/** Words too short or too common to tell a side ("fc", "sk", "de"). */
const SHORTEST_WORD = 4

const sideWords = (names: readonly string[]): Set<string> =>
  new Set(names.flatMap((name) => foldName(name).split(' ')).filter((word) => word.length >= SHORTEST_WORD))

/** Whether a listing's text names both sides of the fixture, by any of their names' longer words. */
function namesBoth(entry: ScheduleEntry, fixture: FeedFixture): boolean {
  const words = new Set(foldName(`${entry.home ?? ''} ${entry.away ?? ''} ${entry.title} ${entry.description}`).split(' '))
  const named = (side: Set<string>): boolean => [...side].some((word) => words.has(word))
  return named(sideWords(fixture.home)) && named(sideWords(fixture.away))
}

/**
 * The fixtures of [from, until) that no match row carries, not over, each with the broadcasters the listings
 * name for it, by kick-off: the page lists every game of the day, the ones without a channel at the
 * provider as plain information after (or among) the playable ones.
 */
export function unplacedFixtures(
  fixtures: readonly FeedFixture[],
  matches: readonly Pick<Match, 'start' | 'home'>[],
  schedule: readonly ScheduleEntry[],
  from: number,
  until: number
): UnplacedFixture[] {
  const placed = new Set(matches.map((match) => `${match.start}|${match.home}`))
  const unplaced: UnplacedFixture[] = []
  for (const fixture of fixtures) {
    if (fixture.state === 'post' || fixture.start < from || fixture.start >= until) continue
    if (placed.has(`${fixture.start}|${fixture.home[0] ?? ''}`)) continue
    const broadcasters = [
      ...new Set(
        schedule
          .filter(
            (entry) =>
              Math.abs(entry.start - fixture.start) <= LISTING_SLACK_MS &&
              !/(?<!\p{L})(bant|tekrar)(?!\p{L})/iu.test(entry.title) &&
              namesBoth(entry, fixture)
          )
          .map((entry) => entry.channel)
      )
    ]
    unplaced.push({ fixture, broadcasters })
  }
  return unplaced.sort((a, b) => a.fixture.start - b.fixture.start)
}
