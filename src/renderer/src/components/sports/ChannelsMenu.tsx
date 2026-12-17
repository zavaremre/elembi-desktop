import { useEffect, useRef } from 'react'
import { useT } from '@/i18n'
import type { Match } from '@shared/types'

/** The menu's width, kept inside the window when the button is near its right edge. */
const MENU_W = 320
const EDGE = 16

interface ChannelsMenuProps {
  /** The match whose channels are listed, and the button the menu opens under; null when closed. */
  open: { match: Match; anchor: HTMLElement } | null
  onPlay: (match: Match, channelId: number) => void
  onClose: () => void
}

/**
 * Every channel a match is on, as a glass menu under its "+N" button: a popover, so a click outside and
 * Escape close it, and focus moves in. A scroll of the page closes it, as it no longer sits under its row.
 */
export function ChannelsMenu({ open, onPlay, onClose }: ChannelsMenuProps): React.JSX.Element {
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const menu = ref.current
    if (!menu || !open) return
    const rect = open.anchor.getBoundingClientRect()
    menu.style.top = `${Math.round(rect.bottom + 8)}px`
    menu.style.left = `${Math.round(Math.max(EDGE, Math.min(rect.right - MENU_W, window.innerWidth - MENU_W - EDGE)))}px`
    menu.showPopover()
    menu.querySelector('button')?.focus()
    const page = document.getElementById('page')
    const close = (): void => menu.hidePopover()
    page?.addEventListener('scroll', close, { passive: true })
    return () => {
      page?.removeEventListener('scroll', close)
      if (menu.matches(':popover-open')) menu.hidePopover()
    }
  }, [open])

  const channels = open ? [{ channelId: open.match.channelId, channelName: open.match.channelName }, ...(open.match.alternatives ?? [])] : []

  return (
    <div
      ref={ref}
      popover="auto"
      role="menu"
      aria-label={open ? t('sport.channelsOf', { home: open.match.home, away: open.match.away }) : undefined}
      onToggle={(event) => {
        if (event.newState === 'closed') {
          onClose()
          open?.anchor.focus()
        }
      }}
      style={{ width: MENU_W, inset: 'auto', margin: 0, position: 'fixed' }}
      className="glass max-h-[60vh] overflow-y-auto rounded-[calc(var(--u)*22)] p-[calc(var(--u)*8)] text-tx"
    >
      {open
        ? channels.map((channel) => (
            <button
              key={channel.channelId}
              type="button"
              role="menuitem"
              onClick={() => {
                ref.current?.hidePopover()
                onPlay(open.match, channel.channelId)
              }}
              className="flex h-[max(40px,calc(var(--u)*52))] w-full items-center gap-[calc(var(--u)*12)] rounded-[calc(var(--u)*14)] px-[calc(var(--u)*14)] text-left text-[max(13px,calc(var(--u)*17))] font-semibold hover:bg-white hover:text-ink focus-visible:bg-white focus-visible:text-ink"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="flex-none">
                <path d="M7 4.5v15l12-7.5z" />
              </svg>
              <span className="truncate">{channel.channelName}</span>
            </button>
          ))
        : null}
    </div>
  )
}
