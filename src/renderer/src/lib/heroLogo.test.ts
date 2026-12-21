import { describe, expect, it } from 'vitest'
import { LOGO_MAX_H, LOGO_MAX_W, heroLogoBox } from './heroLogo'

describe('heroLogoBox', () => {
  it('gives a common wordmark about 400 x 133 board px', () => {
    const box = heroLogoBox(3)
    expect(box.width).toBeCloseTo(400, -1)
    expect(box.height).toBe(133)
  })

  it('caps a stacked or square logo by height', () => {
    expect(heroLogoBox(1)).toEqual({ width: LOGO_MAX_H, height: LOGO_MAX_H })
    expect(heroLogoBox(1.5).height).toBe(LOGO_MAX_H)
  })

  it('caps a very wide wordmark by width', () => {
    expect(heroLogoBox(8)).toEqual({ width: LOGO_MAX_W, height: 60 })
  })

  it('keeps shapes in between at the same area', () => {
    const a = heroLogoBox(2.5)
    const b = heroLogoBox(4)
    expect(Math.abs(a.width * a.height - b.width * b.height)).toBeLessThan(400 * 133 * 0.02)
  })

  it('falls back to a wordmark shape for a broken ratio', () => {
    expect(heroLogoBox(Number.NaN)).toEqual(heroLogoBox(3))
    expect(heroLogoBox(0)).toEqual(heroLogoBox(3))
  })
})
