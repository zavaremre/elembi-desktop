import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import lockup from '@/assets/brand/elembi-lockup.svg'
import { useT, type Key } from '@/i18n'

export type Section = 'home' | 'search' | 'movies' | 'series' | 'live' | 'sports' | 'favorites' | 'settings'

interface AppHeaderProps {
  section: Section
  onSection: (section: Section) => void
  onSearch: () => void
  onRefresh: () => void
  refreshing: boolean
  providerOk: boolean
  canGoBack: boolean
  onBack: () => void
}

const NAV: { id: Section; key: Key }[] = [
  /* The TV's order, with Discover (which the TV reaches from its search button) before Favourites. */
  { id: 'home', key: 'nav.home' },
  { id: 'sports', key: 'nav.sports' },
  { id: 'live', key: 'nav.live' },
  { id: 'movies', key: 'nav.movies' },
  { id: 'series', key: 'nav.series' },
  { id: 'search', key: 'nav.discover' },
  { id: 'favorites', key: 'nav.favorites' }
]

/**
 * The header as on the TV: the logo at the left, the tabs centred on the
 * window in a frosted capsule with one lens behind them, and the search,
 * refresh and settings buttons at the right. The lens marks the open tab and
 * follows the pointer or the keyboard along the row, brightening while it
 * does, so the open tab and the one about to be chosen never look alike.
 */
export function AppHeader({
  section,
  onSection,
  onSearch,
  onRefresh,
  refreshing,
  providerOk,
  canGoBack,
  onBack
}: AppHeaderProps): React.JSX.Element {
  const t = useT()
  const [scrolled, setScrolled] = useState(false)
  const [pill, setPill] = useState({ left: 0, width: 0 })
  /* The tab the pointer or the keyboard is on, where the lens goes and
     brightens, as on the TV. Kept in a ref as well for the resize observers,
     which are set up once per section and need the current value. */
  const [reached, setReached] = useState<Section | null>(null)
  const navRef = useRef<HTMLElement>(null)
  const hovered = useRef<Section | null>(null)

  useEffect(() => {
    const scroller = document.getElementById('page')
    if (!scroller) return
    const onScroll = (): void => setScrolled(scroller.scrollTop > 40)
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => scroller.removeEventListener('scroll', onScroll)
  }, [])

  const place = (id: Section | null): void => {
    const nav = navRef.current
    const target = nav?.querySelector<HTMLButtonElement>(`[data-nav="${id ?? section}"]`)
    /* Settings has no tab; without one the lens goes, rather than staying on
       the last tab and saying that page is open. */
    setPill(target ? { left: target.offsetLeft, width: target.offsetWidth } : { left: 0, width: 0 })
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
    const onResize = (): void => place(hovered.current)
    window.addEventListener('resize', onResize)

    /*
     * Measured once, the pill kept whatever width the fallback font gave the
     * labels: the web font swaps in afterwards, every button moves, and the pill
     * stays behind sitting off the word it belongs to. These re-measure when
     * the real metrics exist — fonts.ready for the swap, the observer for any
     * other reflow of the row.
     */
    void document.fonts?.ready.then(() => place(hovered.current))
    const nav = navRef.current
    const observer = new ResizeObserver(() => place(hovered.current))
    if (nav) observer.observe(nav)

    return () => {
      window.removeEventListener('resize', onResize)
      observer.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section])

  return (
    <>
      {/*
        * Fixed behind the header rather than inside it: it blurs the page
        * scrolling under the band, so it has to sit between the two.
        */}
      <span className={`veil ${scrolled ? 'is-scrolled' : ''}`} aria-hidden="true">
        <span className="veil-tint" />
        <span className="veil-b1" />
        <span className="veil-b2" />
        <span className="veil-b3" />
        <span className="veil-b4" />
      </span>

      <header
      /* No background or blur: the veil below carries both, so they can fade
         out instead of ending on a line. drag only does anything on macOS,
         where this band is the hidden title bar; the room its traffic lights
         need is in --pad, so the logo starts on the page's own column. */
      className="drag sticky top-0 z-60 flex h-[66px] shrink-0 items-center px-[var(--pad)]"
    >

      {/* drag has to be repeated: -webkit-app-region is not inherited, so this
          wrapper would otherwise carve the band out of the header. The three
          columns keep the tabs on the window's centre line while both sides
          have room, and let them give way rather than overlap the logo in a
          narrow window. */}
      <div className="drag shell relative z-10 grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-4">
        {/* No min-w-0 here: the column has to keep the logo's width as its floor,
            which is what pushes the tabs aside instead of under it. */}
        <div className="flex items-center gap-4">
          {canGoBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label={t('shell.back')}
              className="nodrag grid h-10 w-10 flex-none place-items-center rounded-full border border-glass-line bg-glass backdrop-blur-[24px] transition-colors hover:bg-white/20"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" aria-hidden="true">
                <path d="m15 6-6 6 6 6" />
              </svg>
            </button>
          ) : null}
          <img src={lockup} alt="Elembi IPTV" width={113} height={22} className="h-[22px] w-auto flex-none" draggable={false} />
        </div>

        <nav
          ref={navRef}
          aria-label={t('shell.nav')}
          className="nodrag relative hidden gap-0.5 rounded-full border border-glass-line bg-glass p-1 text-[14.5px] shadow-[inset_0_1px_0_rgba(255,255,255,.22)] backdrop-blur-[28px] backdrop-saturate-[1.6] md:flex"
          onMouseLeave={release}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1 bottom-1 z-0 rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,.3)] transition-[left,width,background-color] duration-[240ms] ease-[var(--ease-out2)] motion-reduce:transition-none ${
              reached ? 'bg-tab-focus' : 'bg-tab-open'
            }`}
            style={{ left: pill.left, width: pill.width, opacity: pill.width ? 1 : 0 }}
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
              /* Tighter below 1240 px: at the 1100 px minimum, with the back
                 button showing, the full padding left the row 17 px wider than
                 the window and the tabs ran under the logo. */
              className={`relative z-1 rounded-full px-3 py-[7px] min-[1240px]:px-4 ${
                section === item.id ? 'font-semibold text-tx' : reached === item.id ? 'font-medium text-tx' : 'font-medium text-white/78'
              }`}
            >
              {t(item.key)}
            </button>
          ))}
        </nav>

        {/* The column fills the space right of the tabs, so only the buttons
            are taken out of the drag band; marking the whole column left the
            empty stretch before them dead to a drag. */}
        <div className="drag flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onSearch}
            aria-label={t('shell.search')}
            aria-keyshortcuts="Meta+K Control+K"
            title={t('shell.search')}
            className="nodrag grid h-10 w-10 place-items-center rounded-full border border-glass-line bg-glass text-tx backdrop-blur-[24px] transition-colors hover:bg-white/20"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M16.5 16.5 21 21" />
            </svg>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            aria-label={t('shell.refresh')}
            title={t('shell.refresh')}
            className="nodrag grid h-10 w-10 place-items-center rounded-full border border-glass-line bg-glass text-tx backdrop-blur-[24px] transition-colors hover:bg-white/20"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
              className={refreshing ? 'animate-spin motion-reduce:animate-none' : ''}
            >
              <path d="M21 12a9 9 0 1 1-3-6.7" />
              <path d="M21 4v5h-5" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onSection('settings')}
            aria-label={t('shell.settings')}
            title={t('shell.settings')}
            className="relative nodrag grid h-10 w-10 place-items-center rounded-full border border-glass-line bg-glass text-tx backdrop-blur-[24px] transition-colors hover:bg-white/20"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <circle cx="12" cy="12" r="3.2" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15H4.5a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.06-.06A2 2 0 1 1 8.57 5.2l.06.06A1.7 1.7 0 0 0 10.5 5.6V5.5a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 11h.1a2 2 0 1 1 0 4h-.1Z" />
            </svg>
            <span
              className={`absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-ink ${providerOk ? 'bg-score' : 'bg-live'}`}
              aria-label={providerOk ? t('shell.providerOk') : t('shell.providerDown')}
            />
          </button>
        </div>
      </div>
      </header>
    </>
  )
}
