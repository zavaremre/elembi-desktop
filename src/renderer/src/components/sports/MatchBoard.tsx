import { useRef, useState } from 'react'
import { useLocale, useT, type Key } from '@/i18n'
import { clock } from '@/lib/fmt'
import { filterEntries, flattenGroups, groupEntries, nowItemIndex, type BoardEntry, type BoardFilter } from '@/lib/sportBoard'
import { useViewportUnit } from '@/hooks/useViewportUnit'
import { useWindowedList } from '@/hooks/useWindowedList'
import type { Reminders } from '@/hooks/useReminders'
import type { Match, Sport } from '@shared/types'
import { BoardRow } from './BoardRow'
import { ChannelsMenu } from './ChannelsMenu'

const FILTERS: { id: BoardFilter; label: Key }[] = [
  { id: 'all', label: 'sport.filter.all' },
  { id: 'live', label: 'sport.filter.live' },
  { id: 'replays', label: 'sport.filter.replays' }
]

/** A competition's heading and a game's row, in px of the 1920 design (index.css --u), with their floors. */
const HEADER_U = 76
const HEADER_MIN = 50
const ROW_U = 100
const ROW_MIN = 68
/** The space under each row, inside its height, and between two columns. */
const ROW_GAP_U = 10
const COLUMN_GAP_U = 16
/** From this window width (the design's --u × 1920) the games sit two abreast, as the TVs' cards do. */
const TWO_COLUMNS_FROM = 1360

const SPORT_LABEL: Record<Sport, Key> = {
  football: 'sport.football',
  basketball: 'sport.basketball',
  volleyball: 'sport.volleyball',
  tennis: 'sport.tennis',
  handball: 'sport.handball',
  motorsport: 'sport.motorsport',
  americanFootball: 'sport.americanFootball',
  hockey: 'sport.hockey',
  baseball: 'sport.baseball',
  combat: 'sport.combat',
  other: 'sport.other'
}

/** The country names in the interface's language, where the runtime has them. */
function regionNames(locale: string): Intl.DisplayNames | null {
  try {
    return new Intl.DisplayNames([locale], { type: 'region' })
  } catch {
    return null
  }
}

/** The home nations, which play apart and have no name of their own in Intl.DisplayNames. */
const HOME_NATIONS: Record<string, Key> = {
  'gb-eng': 'region.gbEng',
  'gb-sct': 'region.gbSct',
  'gb-wls': 'region.gbWls',
  'gb-nir': 'region.gbNir'
}

/** A two-letter country code as its name; "uk"/"en" are Britain's, anything else unknown is left out. */
function regionName(names: Intl.DisplayNames | null, code: string): string | null {
  const region = code === 'uk' || code === 'en' ? 'GB' : code.toUpperCase()
  if (!names || !/^[A-Z]{2}$/.test(region)) return null
  try {
    const name = names.of(region)
    return name && name !== region ? name : null
  } catch {
    return null
  }
}

interface MatchBoardProps {
  /** The day's games of the chosen sport on the provider's channels. */
  entries: BoardEntry[]
  now: number
  /** Today's list has a "now" to jump to; tomorrow's does not. */
  canJump: boolean
  badges: Map<string, string>
  reminders: Reminders
  onPlay: (match: Match, channelId: number) => void
}

/**
 * Every game of the day on the provider's channels as one list, grouped by kick-off and competition, with the
 * chips "All · Live · Replays" (the games themselves, those on now, the day's replays) and "Jump to now" in a bar that stays at the top. Hundreds of rows
 * on a busy day, so only those near the window are drawn.
 */
export function MatchBoard({ entries, now, canJump, badges, reminders, onPlay }: MatchBoardProps): React.JSX.Element {
  const t = useT()
  const locale = useLocale()
  const unit = useViewportUnit()
  const [filter, setFilter] = useState<BoardFilter>('all')
  const [menu, setMenu] = useState<{ match: Match; anchor: HTMLElement } | null>(null)
  const barRef = useRef<HTMLDivElement>(null)

  const replays = filter === 'replays'
  const groups = groupEntries(filterEntries(entries, filter, null, () => true), new Intl.Collator(locale))
  const columns = unit * 1920 >= TWO_COLUMNS_FROM ? 2 : 1
  const items = flattenGroups(groups, columns)
  const headerHeight = Math.max(HEADER_MIN, Math.round(HEADER_U * unit))
  const rowHeight = Math.max(ROW_MIN, Math.round(ROW_U * unit))
  const gap = Math.round(ROW_GAP_U * unit)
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

  const regions = regionNames(locale)
  /* "FA Cup · Tayland": the country where the feed gives it, as a competition's name is often another country's too. */
  const leagueOf = (item: { league: string; country: string | null; sport: Sport }): string => {
    const league = item.league || t(SPORT_LABEL[item.sport])
    const code = item.country
    const nation = code ? HOME_NATIONS[code] : undefined
    const country = nation ? t(nation) : code ? regionName(regions, code.slice(0, 2)) : null
    /* "Suudi Arabistan Pro Lig" already says where it is played. */
    const said = country !== null && league.toLocaleLowerCase(locale).includes(country.toLocaleLowerCase(locale))
    return country && !said ? `${league} · ${country}` : league
  }

  return (
    <section aria-label={t(replays ? 'sport.replays.list' : 'sport.list')} className="pt-[calc(var(--u)*28)]">
      {/* The macOS title-bar strip covers the top 24 px of the window, so the bar sits below it. */}
      <div ref={barRef} className="sticky top-0 z-30 bg-ink/92 px-[var(--pad)] pt-6 pb-[calc(var(--u)*16)] backdrop-blur-[20px]">
        <div className="flex items-center gap-[calc(var(--u)*10)]">
          <div role="group" aria-label={t('sport.filter.label')} className="flex min-w-0 flex-1 flex-wrap gap-[calc(var(--u)*10)]">
            {FILTERS.map((item) => (
              <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)} className="chip">
                {item.id === 'live' ? <span aria-hidden="true" className="h-2 w-2 rounded-full bg-live" /> : null}
                {t(item.label)}
              </button>
            ))}
          </div>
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

      {items.length === 0 ? (
        <p className="px-[var(--pad)] pt-[calc(var(--u)*28)] text-[max(14px,calc(var(--u)*20))] font-medium text-white/55">{t(replays ? 'sport.replays.none' : 'sport.noneFilter')}</p>
      ) : (
        <div ref={listRef} role="list" className="relative" style={{ height: offsets.at(-1) ?? 0 }}>
          {items.slice(range[0], range[1]).map((item, index) => {
            const at = range[0] + index
            const top = offsets[at] ?? 0
            if (item.kind === 'header') {
              return (
                <div key={item.key} role="listitem" className="absolute inset-x-0 flex items-end px-[var(--pad)] pb-[calc(var(--u)*12)]" style={{ top, height: headerHeight }}>
                  <h3 className="flex min-w-0 items-center gap-[calc(var(--u)*14)] text-[max(15px,calc(var(--u)*22))] font-semibold tracking-[-0.01em]">
                    {item.group.live ? (
                      <span className="flex-none rounded-full bg-live px-[calc(var(--u)*10)] py-[calc(var(--u)*3)] text-[max(11px,calc(var(--u)*14))] font-bold tracking-[0.04em]">
                        {t('match.live')}
                      </span>
                    ) : null}
                    <span className="flex-none tabular-nums">{clock(item.group.start)}</span>
                    {item.byTime ? null : (
                      <>
                        <span aria-hidden="true" className="text-white/30">
                          ·
                        </span>
                        <span className="truncate text-white/70">
                          {leagueOf({ league: item.group.league, country: item.group.country, sport: item.group.entries[0]?.sport ?? 'other' })}
                        </span>
                      </>
                    )}
                  </h3>
                </div>
              )
            }
            return (
              <div
                key={item.key}
                className="absolute inset-x-0 grid px-[var(--pad)]"
                style={{ top, height: rowHeight, paddingBottom: gap, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, columnGap: Math.round(COLUMN_GAP_U * unit) }}
              >
                {item.entries.map((entry) => (
                  <div key={entry.key} role="listitem" className="min-w-0">
                    <BoardRow
                      entry={entry}
                      badges={badges}
                      now={now}
                      compact={columns > 1}
                      league={columns > 1 ? leagueOf(entry) : null}
                      reminded={reminders.has(entry.match)}
                      onRemind={reminders.toggle}
                      onPlay={onPlay}
                      onChannels={(chosen, anchor) => setMenu({ match: chosen, anchor })}
                    />
                  </div>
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
