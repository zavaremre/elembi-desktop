import { describe, expect, it } from 'vitest'
import { playTarget, watchedShares } from './playTarget'
import type { Progress } from '@shared/types'

const seen = (id: number, position: number, updated: number): Progress => ({
  key: `series:${id}`,
  kind: 'series',
  id,
  url: '',
  title: '',
  position,
  duration: 100,
  updated
})
const season = (number: number, ...ids: number[]): { season: number; episodes: { id: number }[] } => ({
  season: number,
  episodes: ids.map((id) => ({ id }))
})
const SHOW = [season(2, 21, 22), season(1, 11, 12, 13)]

describe('playTarget', () => {
  it('starts a new series at its first episode', () => {
    expect(playTarget(SHOW, [])).toEqual({ season: 1, index: 0, resumed: false })
  })
  it('carries on with the episode left half way, the last one watched', () => {
    expect(playTarget(SHOW, [seen(12, 40, 5), seen(13, 40, 9), seen(11, 100, 1)])).toEqual({ season: 1, index: 2, resumed: true })
  })
  it('moves on to the next episode, and to the next season after the last one', () => {
    expect(playTarget(SHOW, [seen(11, 96, 5)])).toEqual({ season: 1, index: 1, resumed: true })
    expect(playTarget(SHOW, [seen(13, 96, 5)])).toEqual({ season: 2, index: 0, resumed: true })
  })
  it('steps over an empty season', () => {
    expect(playTarget([season(1, 11), season(2), season(3, 31)], [seen(11, 99, 5)])).toEqual({ season: 3, index: 0, resumed: true })
  })
  it('starts over once the last episode is seen', () => {
    expect(playTarget(SHOW, [seen(22, 100, 5)])).toEqual({ season: 1, index: 0, resumed: false })
  })
  it('has nothing to play without episodes', () => {
    expect(playTarget([], [])).toBeNull()
    expect(playTarget([season(1)], [])).toBeNull()
  })
})

describe('watchedShares', () => {
  it('is how far each episode was watched, never past its end', () => {
    expect([...watchedShares([seen(1, 25, 1), seen(2, 130, 1), { ...seen(3, 10, 1), duration: 0 }]).values()]).toEqual([0.25, 1, 0])
  })
})
