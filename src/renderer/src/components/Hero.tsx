import { useEffect, useState } from 'react'
import { useT } from '@/i18n'
import { Backdrop } from './Backdrop'
import { dur, score } from '@/lib/fmt'
import { logo } from '@/lib/img'
import type { TmdbItem } from '@shared/types'

interface HeroProps {
  items: TmdbItem[]
  loading: boolean
  /** Plays the title the provider carries: a film starts, a series opens its episodes. */
  onPlay: (item: TmdbItem) => void
  onOpen: (item: TmdbItem) => void
}

const ROTATE_MS = 7600
/** The overview is cut to a few lines, as on the TV. */
const OVERVIEW_MAX = 200

/**
 * The home page's featured title as the TV draws it: the backdrop on the right fading into the page on
 * the left and at the bottom, the title's logo art (its name when TMDB has none), one meta line, a short
 * overview, "İzle" and "Detaylar", and the page dots. It rotates on its own unless motion is reduced.
 */
export function Hero({ items, loading, onPlay, onOpen }: HeroProps): React.JSX.Element {
  const t = useT()
  const [index, setIndex] = useState(0)
  /* Bumped on manual navigation so the auto-rotate timer starts over. */
  const [epoch, setEpoch] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused || items.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % items.length), ROTATE_MS)
    return () => window.clearInterval(timer)
  }, [items.length, epoch, paused])

  const goTo = (target: number): void => {
    if (items.length === 0) return
    setIndex(((target % items.length) + items.length) % items.length)
    setEpoch((value) => value + 1)
  }

  const item = items[index]

  if (loading || !item) {
    return (
      <section aria-busy="true" className="relative -mt-[66px] h-[clamp(460px,68vh,720px)] shrink-0">
        <div className="shell flex h-full flex-col justify-end gap-4 px-[var(--pad)] pb-[clamp(56px,8vh,96px)]">
          <span className="h-[72px] w-[300px] rounded-[14px] bg-surf" />
          <span className="h-4 w-[260px] rounded-full bg-surf" />
          <span className="h-4 w-[420px] max-w-full rounded-full bg-surf" />
          <span className="mt-2 h-11 w-[220px] rounded-full bg-surf" />
        </div>
      </section>
    )
  }

  const art = logo(item.logo)
  const meta = [
    item.kind === 'tv' ? t('hero.kind.tv') : t('hero.kind.movie'),
    item.kind === 'tv' ? t('season.seasons', { n: item.seasons ?? 1 }) : dur(item.runtime, t),
    item.year,
    item.genres.slice(0, 2).join(', ')
  ].filter(Boolean)
  const overview = item.overview.length > OVERVIEW_MAX ? `${item.overview.slice(0, OVERVIEW_MAX - 1).trimEnd()}…` : item.overview

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('hero.region')}
      className="relative -mt-[66px] h-[clamp(460px,68vh,720px)] shrink-0 overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* The picture takes the right three quarters, as on the board, and melts into the page. */}
      <div className="absolute inset-y-0 right-0 w-[78%]">
        <Backdrop key={item.id} path={item.backdrop} alt="" />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-ink)_22%,rgba(8,9,11,.55)_40%,rgba(8,9,11,0)_62%),linear-gradient(0deg,var(--color-ink)_0%,rgba(8,9,11,.45)_22%,rgba(8,9,11,0)_48%),linear-gradient(180deg,rgba(8,9,11,.55)_0%,rgba(8,9,11,0)_18%)]"
      />

      <div className="shell relative z-3 flex h-full flex-col justify-end px-[var(--pad)] pb-[clamp(48px,7vh,88px)]">
        <div key={item.id} className="fadeup flex max-w-[min(620px,46vw)] flex-col gap-3.5">
          {art ? (
            <img
              src={art}
              alt={item.title}
              draggable={false}
              className="max-h-[clamp(64px,10vh,120px)] w-auto max-w-[min(380px,100%)] self-start object-contain object-left drop-shadow-[0_4px_24px_rgba(0,0,0,.5)]"
            />
          ) : (
            <h1 className="text-[clamp(32px,3vw,48px)] leading-[1.06] font-bold tracking-[-0.025em]">{item.title}</h1>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[clamp(14px,0.8vw,16px)] font-semibold text-white/80">
            {item.rating > 0 ? (
              <span className="flex items-center gap-1 text-gold">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
                </svg>
                {score(item.rating, t)}
              </span>
            ) : null}
            {meta.map((m) => (
              <span key={m}>{m}</span>
            ))}
          </div>

          {overview ? <p className="line-clamp-3 text-[clamp(15px,0.9vw,18px)] leading-[1.5] font-medium text-white/72">{overview}</p> : null}

          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => onPlay(item)} className="btn-primary pr-6 pl-5">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 4.5v15l12-7.5z" />
              </svg>
              {t('match.watch')}
            </button>
            <button type="button" onClick={() => onOpen(item)} className="btn-glass">
              {t('hero.details')}
            </button>
          </div>
        </div>

        {items.length > 1 ? (
          <div className="absolute right-[var(--pad)] bottom-[clamp(48px,7vh,88px)] flex h-11 items-center gap-1">
            {items.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={t('hero.nth', { n: i + 1 })}
                aria-current={i === index}
                className="grid h-6 place-items-center px-[3px]"
              >
                <span
                  className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none ${
                    i === index ? 'w-6 bg-white' : 'w-1.5 bg-white/35 hover:bg-white/60'
                  }`}
                />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}
