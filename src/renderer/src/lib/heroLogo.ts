/*
 * The home hero's title logo, in board px (one board px = var(--u)). Logos come in every shape, from a thin
 * wide wordmark to a stacked square badge; giving each the same area (not the same width or height) gives them
 * about the same optical weight, the idea behind wordmarkHeight. A common wordmark is 225 px wide at 1440 (u = 0.75),
 * about the 220 of the home board "02 · Vitrin", and no logo is over 300 x 94 there.
 */
const LOGO_AREA = 300 * 100
export const LOGO_MAX_W = 400
export const LOGO_MAX_H = 125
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
