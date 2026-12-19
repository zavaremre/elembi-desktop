import { describe, expect, it } from 'vitest'
import { isHeroHeld, type HeroCover } from './heroPause'

const inSight: HeroCover = { windowHidden: false, player: null, dialogOpen: false }

describe('isHeroHeld', () => {
  it('lets the hero turn while Home is in sight', () => {
    expect(isHeroHeld(inSight)).toBe(false)
  })

  it('holds it behind the full player, but not beside the mini player, which leaves Home in view', () => {
    expect(isHeroHeld({ ...inSight, player: 'full' })).toBe(true)
    expect(isHeroHeld({ ...inSight, player: 'mini' })).toBe(false)
  })

  it('holds it while the window is minimised or hidden', () => {
    expect(isHeroHeld({ ...inSight, windowHidden: true })).toBe(true)
    expect(isHeroHeld({ ...inSight, windowHidden: true, player: 'mini' })).toBe(true)
  })

  it('holds it under a dialog', () => {
    expect(isHeroHeld({ ...inSight, dialogOpen: true })).toBe(true)
  })
})
