import { describe, expect, it } from 'vitest'
import { nextConnection, type ConnectionPhase, type ConnectionSnapshot } from './connectionRestore'

const BAD: ConnectionSnapshot = { bad: true, good: false }
const GOOD: ConnectionSnapshot = { bad: false, good: true }
const LOADING: ConnectionSnapshot = { bad: false, good: false }

/* Runs a sequence of renders and counts the announcements. */
function announcements(steps: ConnectionSnapshot[]): number {
  let phase: ConnectionPhase = 'unknown'
  let count = 0
  for (const step of steps) {
    const next = nextConnection(phase, step)
    phase = next.phase
    if (next.restored) count++
  }
  return count
}

describe('nextConnection', () => {
  it('says nothing on a launch that simply works', () => {
    expect(announcements([LOADING, GOOD, GOOD])).toBe(0)
  })

  it('says it once when a failed or held line works again', () => {
    expect(announcements([LOADING, BAD, BAD, LOADING, GOOD, GOOD, GOOD])).toBe(1)
  })

  it('never on reloads, line checks or remounts while it keeps working', () => {
    expect(announcements([GOOD, LOADING, GOOD, LOADING, LOADING, GOOD])).toBe(0)
  })

  it('once per real change when the line goes down and up again', () => {
    expect(announcements([GOOD, BAD, GOOD, LOADING, GOOD, BAD, LOADING, GOOD])).toBe(2)
  })
})
