import { useLayoutEffect, useRef, useState } from 'react'
import { useT, type Key } from '@/i18n'
import { Wordmark } from './Wordmark'

export type Section = 'home' | 'search' | 'find' | 'movies' | 'series' | 'live' | 'sports' | 'favorites' | 'settings'

interface AppHeaderProps {
  /** The open tab; none on a title's or a person's page, as on the TV (TvDetailChrome). */
  section: Section | null
  onSection: (section: Section) => void
  onSearch: () => void
  /** A page opened from another (a title, a person, a list): the back button shows. */
  canGoBack: boolean
  onBack: () => void
}

/* The TV's tabs in its order (shell/TvHeader.kt NAV_TABS). Discover is not among them: the TV reaches it
   from search, and so does this app (the search window's "see all"). */
const NAV: { id: Section; key: Key }[] = [
  { id: 'home', key: 'nav.home' },
  { id: 'sports', key: 'nav.sports' },
  { id: 'live', key: 'nav.live' },
  { id: 'movies', key: 'nav.movies' },
  { id: 'series', key: 'nav.series' },
  { id: 'favorites', key: 'nav.favorites' }
]

/**
 * The TV's header (elembi-mobile apps/tv-android shell/TvHeader.kt): "elembi" with the live dot at the
 * left, the tabs in a capsule centred on the window with one lens behind them, the search field and
 * settings at the right. It is part of the page, as on the TV: it scrolls away with the content. The TV's
 * dark veil behind it is left out (Emre, 2026-12-20, as on the phones): the picture under the header shows
 * as it is, and everything in the header reads on its own frosted ground.
 * The lens rests dim on the open tab and turns white under the pointer, as focus does on the TV.
 *
 * The search field (Emre, 2026-12-22) is a button in a field's shape: it opens the search page, where the
 * typing happens. It gives way to the capsule, which stays centred: up to 240 px, then what the right side
 * has left, then a round button with the magnifier alone.
 */
export function AppHeader({ section, onSection, onSearch, canGoBack, onBack }: AppHeaderProps): React.JSX.Element {
  const t = useT()
  const [lens, setLens] = useState({ left: 0, width: 0 })
  const [reached, setReached] = useState<Section | null>(null)
  const navRef = useRef<HTMLElement>(null)
  const hovered = useRef<Section | null>(null)

  const place = (id: Section | null): void => {
    const target = navRef.current?.querySelector<HTMLButtonElement>(`[data-nav="${id ?? section}"]`)
    /* Settings has no tab: without one the lens goes rather than marking another page open. */
    setLens(target ? { left: target.offsetLeft, width: target.offsetWidth } : { left: 0, width: 0 })
  }

  const reach = (id: Section): void => {
    hovered.current = id
    setReached(id)
    place(id)
  }

  const release = (): void => {
    hovered.current = null
    setReached(null)
    place(null)
  }

  useLayoutEffect(() => {
    place(null)
    /* Measured again once the web font has its metrics and on any reflow of the row. */
    void document.fonts?.ready.then(() => place(hovered.current))
    const nav = navRef.current
    const observer = new ResizeObserver(() => place(hovered.current))
    if (nav) observer.observe(nav)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section])

  return (
    <>
      {/* The window's title bar on macOS: the header scrolls away, so a strip stays to drag it by. */}
      <span className="drag pointer-events-none fixed inset-x-0 top-0 z-60 h-6" aria-hidden="true" />
      <header className="drag relative z-60 flex h-[var(--header)] shrink-0 items-center px-[var(--pad)]">
        <div className="drag grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4">
          <div className="flex min-w-0 items-center gap-[calc(var(--u)*16)]">
            {canGoBack ? (
              <button type="button" onClick={onBack} aria-label={t('shell.back')} title={t('shell.back')} className="nodrag btn-icon is-frosted flex-none">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m15 6-6 6 6 6" />
                </svg>
              </button>
            ) : null}
            <Wordmark />
          </div>

          <nav
            ref={navRef}
            aria-label={t('shell.nav')}
            className="frosted nodrag relative flex gap-[calc(var(--u)*2.67)] rounded-full p-[calc(var(--u)*5.33)]"
            onMouseLeave={release}
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-[calc(var(--u)*5.33)] z-0 rounded-full transition-[left,width,background-color] duration-[240ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${
                reached ? 'bg-white' : 'bg-white/18'
              }`}
              style={{ left: lens.left, width: lens.width, opacity: lens.width ? 1 : 0 }}
            />
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                data-nav={item.id}
                aria-current={section === item.id ? 'page' : undefined}
                onClick={() => onSection(item.id)}
                onMouseEnter={() => reach(item.id)}
                onFocus={() => reach(item.id)}
                onBlur={release}
                className={`relative z-1 h-[max(34px,calc(var(--u)*53.33))] rounded-full px-[calc(var(--u)*24)] text-[max(13.5px,calc(var(--u)*20))] font-medium tracking-[-0.01em] transition-colors duration-150 ${
                  reached === item.id ? 'text-ink' : section === item.id ? 'text-tx' : 'text-white/70'
                }`}
              >
                {t(item.key)}
              </button>
            ))}
          </nav>

          <div className="drag @container flex min-w-0 items-center justify-end gap-[calc(var(--u)*10.67)]">
            <button
              type="button"
              onClick={onSearch}
              aria-label={t('shell.search')}
              aria-current={section === 'find' ? 'page' : undefined}
              title={t('shell.search')}
              className="frosted nodrag flex h-[var(--header-control)] w-[calc(var(--u)*320)] min-w-0 shrink items-center gap-[max(8px,calc(var(--u)*13.33))] rounded-full px-[max(14px,calc(var(--u)*21.33))] text-white/70 transition-colors duration-150 hover:bg-[rgb(52_57_65/.86)] hover:text-tx aria-[current=page]:bg-white aria-[current=page]:text-ink @max-[156px]:w-[var(--header-control)] @max-[156px]:flex-none @max-[156px]:justify-center @max-[156px]:px-0"
            >
              <svg className="h-[max(15px,calc(var(--u)*22.67))] w-[max(15px,calc(var(--u)*22.67))] flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="m16 16 4.5 4.5" />
              </svg>
              <span className="truncate text-[max(13.5px,calc(var(--u)*20))] font-medium @max-[156px]:hidden">{t('shell.searchField')}</span>
            </button>
            <button
              type="button"
              onClick={() => onSection('settings')}
              aria-label={t('shell.settings')}
              aria-current={section === 'settings' ? 'page' : undefined}
              title={t('shell.settings')}
              className="nodrag btn-icon is-frosted flex-none"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                <circle cx="12" cy="12" r="3.2" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15H4.5a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.06-.06A2 2 0 1 1 8.57 5.2l.06.06A1.7 1.7 0 0 0 10.5 5.6V5.5a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 11h.1a2 2 0 1 1 0 4h-.1Z" />
              </svg>
            </button>
          </div>
        </div>
      </header>
    </>
  )
}
