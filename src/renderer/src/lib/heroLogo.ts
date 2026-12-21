/*
 * The home hero's title logo, in board px (one board px = var(--u)). Logos come in every shape, from a thin
 * wide wordmark to a stacked square badge; giving each the same area (not the same width or height) gives them
 * about the same optical weight, the idea behind wordmarkHeight. Both caps keep it well under the copy below it:
 * at 1440 (u = 0.75) at most 360 x 114 CSS px. The width cap is also held to a quarter of the window in Hero.tsx.
 */
const LOGO_AREA = 400 * 133
export const LOGO_MAX_W = 480
export const LOGO_MAX_H = 152
/* Before the file has told its shape: a common wordmark's. */
export const LOGO_DEFAULT_RATIO = 3

export interface LogoBox {
  width: number
  height: number
}

/** The box a logo of this shape (width / height) is drawn in, in board px. */
export function heroLogoBox(ratio: number): LogoBox {
  const shape = Number.isFinite(ratio) && ratio > 0 ? ratio : LOGO_DEFAULT_RATIO
  let height = Math.sqrt(LOGO_AREA / shape)
  let width = height * shape
  if (width > LOGO_MAX_W) {
    width = LOGO_MAX_W
    height = width / shape
  }
  if (height > LOGO_MAX_H) {
    height = LOGO_MAX_H
    width = height * shape
  }
  return { width: Math.round(width), height: Math.round(height) }
}
