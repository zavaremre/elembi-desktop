import { describe, expect, it } from 'vitest'
import { canAskGuide, GUIDE_GAP_MS, guideAskableAt } from './guideStatus'

const AT = 1_000_000_000

describe('guideAskableAt', () => {
  it('is at once for a guide never asked for', () => {
    expect(guideAskableAt({ fetchedAt: null, failedAt: null }, 0)).toBe(0)
  })

  it('waits for the gap after the last download, and after a later failure', () => {
    expect(guideAskableAt({ fetchedAt: AT, failedAt: null }, 0)).toBe(AT + GUIDE_GAP_MS)
    expect(guideAskableAt({ fetchedAt: AT, failedAt: AT + 5 }, 0)).toBe(AT + 5 + GUIDE_GAP_MS)
  })

  it("waits for the line's pause when that ends later, and forever on a refused password", () => {
    const paused = AT + 2 * GUIDE_GAP_MS
    expect(guideAskableAt({ fetchedAt: AT, failedAt: null }, paused)).toBe(paused)
    expect(guideAskableAt({ fetchedAt: null, failedAt: null }, null)).toBeNull()
  })
})

describe('canAskGuide', () => {
  it('opens at the time, never without one', () => {
    expect(canAskGuide(AT, AT - 1)).toBe(false)
    expect(canAskGuide(AT, AT)).toBe(true)
    expect(canAskGuide(null, AT)).toBe(false)
  })
})
