import type { PlayerMode } from '@/components/Player'

/**
 * When the home hero stands still (decision 2026-12-20, mobile d315b0e / b902fdb / 51bbf0e): nothing turns, no
 * slide's picture loads and TMDB is asked nothing while the viewer cannot see Home. Home being another page is
 * not an input: Home is not rendered then, so its hero is not running at all.
 */
export interface HeroCover {
  /** The window is minimised or hidden (on macOS also when other windows cover it fully). */
  windowHidden: boolean
  /** The player's mode while one is open. The mini player leaves Home in view, as the phones' mini bar does; the Live TV preview never plays over Home. */
  player: PlayerMode | null
  /** A dialog over Home: search, the 18+ question, the line-full notice. */
  dialogOpen: boolean
}

export function isHeroHeld({ windowHidden, player, dialogOpen }: HeroCover): boolean {
  return windowHidden || player === 'full' || dialogOpen
}
