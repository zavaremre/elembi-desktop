import { expect, it } from 'vitest'
import { lookupNote } from './lookupNote'

it('says how far the lookup is, never 100% before its end', () => {
  expect(lookupNote('active', { known: 420, total: 1000 })).toEqual({ state: 'active', percent: 42 })
  expect(lookupNote('active', { known: 9999, total: 10_000 })).toEqual({ state: 'active', percent: 99 })
})

it('says when it has to wait for TMDB', () => {
  expect(lookupNote('paused', { known: 420, total: 1000 })).toEqual({ state: 'paused' })
})

it('is silent when it is over, when none runs and before the first answer', () => {
  expect(lookupNote('active', { known: 1000, total: 1000 })).toBeNull()
  expect(lookupNote('active', { known: 0, total: 0 })).toBeNull()
  expect(lookupNote('off', { known: 0, total: 1000 })).toBeNull()
  expect(lookupNote('loading', { known: 0, total: 1000 })).toBeNull()
})
