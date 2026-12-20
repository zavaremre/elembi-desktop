import { useRef, useState } from 'react'
import { useLocale, useT } from '@/i18n'
import { clock } from '@/lib/fmt'
import {
  POSTER,
  boardColumns,
  boardSections,
  flattenSections,
  nowItemIndex,
  posterUnit,
  type BoardEntry,
  type BoardFilter,
  type BoardSection
} from '@/lib/sportBoard'
import { useViewportUnit } from '@/hooks/useViewportUnit'
import { useWindowedList } from '@/hooks/useWindowedList'
import type { Reminders } from '@/hooks/useReminders'
import type { Match } from '@shared/types'
import { ChannelsMenu } from './ChannelsMenu'
import { MatchPoster } from './MatchPoster'

interface MatchBoardProps {
  /** The day's games of the chosen sport and chip on the provider's channels, each once. */
  entries: BoardEntry[]
  filter: BoardFilter
  now: number
  /** Today's list has a "now" to jump to; tomorrow's does not. */
  canJump: boolean
  badges: Map<string, string>
  reminders: Reminders
  onPlay: (match: Match, channelId: number) => void
  /** The chips row and the day switch, in the bar that stays at the top, before "Jump to now". */
  toolbar: React.ReactNode
  /** What comes between the bar and the cards (the sport channels row). */
  lead?: React.ReactNode
}

/**
 * Every game of the day on the provider's channels as cards (P2 · Saha çizgileri): "Şimdi canlı" first, then the
 * games to come by kick-off hour, each section under a heading across the width and its cards in a grid of four
 * columns from a 1440 window, three from 1200, two below (boardSections). Hundreds of cards on a busy day, so only
 * the lines near the window are drawn. The chips and "Jump to now" stay at the top.
 */
export function MatchBoard({ entries, filter, now, canJump, badges, reminders, onPlay, toolbar, lead = null }: MatchBoardProps): React.JSX.Element {
  const t = useT()
  const locale = useLocale()
  const unit = useViewportUnit()
  const [menu, setMenu] = useState<{ match: Match; anchor: HTMLElement } | null>(null)
  const barRef = useRef<HTMLDivElement>(null)

  const replays = filter === 'replays'
  const columns = boardColumns(unit * 1920)
  const k = posterUnit(unit)
  const items = flattenSections(boardSections(entries, now, new Intl.Collator(locale), columns), columns)
  const headerHeight = Math.round(POSTER.heading * k)
  const rowHeight = Math.round((POSTER.height + POSTER.gap) * k)
  const heights = items.map((item) => (item.kind === 'header' ? headerHeight : rowHeight))
  const { listRef, offsets, range } = useWindowedList(heights)
  const nowIndex = canJump ? nowItemIndex(items, now) : -1

  const jumpToNow = (): void => {
    const page = document.getElementById('page')
    const list = listRef.current
    if (!page || !list || nowIndex < 0) return
    const listTop = list.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    page.scrollTo({ top: listTop + (offsets[nowIndex] ?? 0) - (barRef.current?.offsetHeight ?? 0), behavior: reduce ? 'auto' : 'smooth' })
  }

  const titleOf = (section: BoardSection): string => {
    if (section.kind === 'live') return t('sport.section.live')
    if (section.kind === 'onAir') return t('sport.section.onAir')
    return section.from === section.to ? clock(section.from) : `${clock(section.from)} – ${clock(section.to)}`
  }

  return (
    <section aria-label={t(replays ? 'sport.replays.list' : 'sport.list')} className="pt-[calc(var(--u)*28)]" style={{ '--sk': `${k}px` } as React.CSSProperties}>
      {/* The macOS title-bar strip covers the top 24 px of the window, so the bar sits below it. */}
      <div ref={barRef} className="sticky top-0 z-30 bg-ink/92 px-[var(--pad)] pt-6 pb-[calc(var(--u)*16)] backdrop-blur-[20px]">
        <div className="flex items-center gap-[calc(var(--u)*12)]">
          {toolbar}
          {canJump ? (
            <button type="button" onClick={jumpToNow} disabled={nowIndex < 0} className="chip flex-none disabled:pointer-events-none disabled:opacity-40">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              {t('sport.jumpNow')}
            </button>
          ) : null}
        </div>
      </div>

      {lead}

      {items.length === 0 ? (
        <p className="px-[var(--pad)] pt-[calc(var(--u)*28)] text-[max(14px,calc(var(--u)*20))] font-medium text-white/55">{t(replays ? 'sport.replays.none' : 'sport.noneFilter')}</p>
      ) : (
        <div ref={listRef} role="list" className="relative" style={{ height: offsets.at(-1) ?? 0 }}>
          {items.slice(range[0], range[1]).map((item, index) => {
            const top = offsets[range[0] + index] ?? 0
            if (item.kind === 'header') {
              const { section } = item
              return (
                <div key={item.key} role="listitem" className="absolute inset-x-0 flex items-end px-[var(--pad)] pb-[calc(var(--sk)*14)]" style={{ top, height: headerHeight }}>
                  <h3 className="flex w-full min-w-0 items-center gap-[calc(var(--sk)*12)] text-[calc(var(--sk)*20)] leading-[1.2] font-bold tracking-[-0.01em]">
                    {section.kind === 'live' ? <span aria-hidden="true" className="size-[calc(var(--sk)*8)] flex-none rounded-full bg-live" /> : null}
                    <span className="flex-none tabular-nums">{titleOf(section)}</span>
                    <span className="flex-none text-[calc(var(--sk)*13)] font-semibold tracking-normal text-tx3 tabular-nums">
                      {t('sport.matchCount', { n: section.entries.length.toLocaleString(locale) })}
                    </span>
                    <span aria-hidden="true" className="h-px min-w-0 flex-1 bg-white/8" />
                  </h3>
                </div>
              )
            }
            return (
              <div
                key={item.key}
                role="none"
                className="absolute inset-x-0 grid content-start px-[var(--pad)]"
                style={{ top, height: rowHeight, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, columnGap: `calc(var(--sk) * ${POSTER.gap})` }}
              >
                {item.entries.map((entry) => (
                  <MatchPoster
                    key={entry.key}
                    entry={entry}
                    now={now}
                    badges={badges}
                    reminded={reminders.has(entry.match)}
                    onRemind={reminders.toggle}
                    onPlay={onPlay}
                    onChannels={(chosen, anchor) => setMenu({ match: chosen, anchor })}
                  />
                ))}
              </div>
            )
          })}
        </div>
      )}
      <ChannelsMenu open={menu} onPlay={onPlay} onClose={() => setMenu(null)} />
    </section>
  )
}
