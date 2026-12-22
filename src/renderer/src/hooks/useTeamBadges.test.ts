// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Match } from '@shared/types'
import { useTeamBadges } from './useTeamBadges'

const match = (home: string, away: string, logos: Partial<Match> = {}): Match =>
  ({ home, away, homeLogo: null, awayLogo: null, ...logos }) as Match

const keptBadges = vi.fn<(names: string[]) => Promise<Record<string, string | null>>>()
const badges = vi.fn<(names: string[]) => Promise<Record<string, string | null>>>()
const crestsOf = (names: string[]): Record<string, string> => Object.fromEntries(names.map((name) => [name, `https://c/${name}.png`]))

beforeEach(() => {
  vi.useFakeTimers()
  keptBadges.mockReset().mockResolvedValue({})
  badges.mockReset().mockImplementation(async (names) => crestsOf(names))
  Object.assign(window, { elembi: { teams: { keptBadges, badges } } })
})
afterEach(() => {
  vi.useRealTimers()
})

const settle = (ms = 0): Promise<void> =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })

it('looks up only the teams without a logo of their own, and searches only for those not kept', async () => {
  const matches = [match('Kuzey', 'Poyraz', { homeLogo: 'https://feed/kuzey.png' }), match('Lodos', 'Karayel')]
  keptBadges.mockResolvedValue({ Lodos: 'https://c/kept.png', Karayel: null })
  const { result } = renderHook(() => useTeamBadges(matches))
  await settle()
  expect(keptBadges).toHaveBeenCalledWith(['Karayel', 'Lodos', 'Poyraz'])
  expect(badges.mock.calls).toEqual([[['Poyraz']]])
  expect([...result.current]).toEqual([['Lodos', 'https://c/kept.png'], ['Poyraz', 'https://c/Poyraz.png']])
})

it('shows the crests group by group, without waiting for the last search', async () => {
  const matches = [match('A', 'B'), match('C', 'D'), match('E', 'F')]
  badges.mockImplementation((names) => new Promise((resolve) => setTimeout(() => resolve(crestsOf(names)), 8_000)))
  const { result } = renderHook(() => useTeamBadges(matches))
  await settle(8_000)
  expect([...result.current.keys()]).toEqual(['A', 'B', 'C', 'D'])
  await settle(8_000)
  expect([...result.current.keys()]).toEqual(['A', 'B', 'C', 'D', 'E', 'F'])
})

it('asks once more, a minute later, for the teams whose search was refused', async () => {
  const matches = [match('Kuzey', 'Poyraz')]
  badges.mockResolvedValueOnce(crestsOf(['Kuzey'])).mockResolvedValue({})
  const { unmount } = renderHook(() => useTeamBadges(matches))
  await settle(59_000)
  expect(badges).toHaveBeenCalledTimes(1)
  await settle(1_000)
  expect(badges).toHaveBeenLastCalledWith(['Poyraz'])
  await settle(300_000)
  expect(badges).toHaveBeenCalledTimes(2)
  unmount()
})

it('stops asking once the page is gone', async () => {
  const matches = [match('A', 'B'), match('C', 'D'), match('E', 'F')]
  badges.mockImplementation((names) => new Promise((resolve) => setTimeout(() => resolve(crestsOf(names)), 8_000)))
  const { unmount } = renderHook(() => useTeamBadges(matches))
  await settle(1_000)
  unmount()
  await settle(120_000)
  expect(badges).toHaveBeenCalledTimes(1)
})
