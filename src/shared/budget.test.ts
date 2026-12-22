import { expect, it } from 'vitest'
import { knownBudget } from './budget'

it('takes a budget from a thousand dollars up, and none, 0 and a slip as unknown', () => {
  expect(knownBudget(60_000)).toBe(60_000)
  expect(knownBudget(1_000)).toBe(1_000)
  expect(knownBudget(999)).toBeNull()
  expect(knownBudget(90)).toBeNull()
  expect(knownBudget(0)).toBeNull()
  expect(knownBudget(null)).toBeNull()
  expect(knownBudget(undefined)).toBeNull()
})
