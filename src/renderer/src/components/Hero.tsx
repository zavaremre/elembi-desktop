import { useEffect, useState } from 'react'
import { useT } from '@/i18n'
import { Art } from './Art'
import { TitleTone } from './TitleTone'
import { dur, score } from '@/lib/fmt'
import { backdrop, logo } from '@/lib/img'
import type { HeroSlide } from '@/lib/heroSlides'

interface HeroProps {
  items: HeroSlide[]
  loading: boolean
  /** Plays the title the provider carries: a film starts, a series opens its episodes. */
  onPlay: (item: HeroSlide) => void
  onOpen: (item: HeroSlide) => void
}

/** The TV's slide time (home/HomeHero.kt ROTATE_MS). */
const ROTATE_MS = 7600
/** Past 170 characters the overview is cut, at its last full sentence when that keeps 90 (HomeHero.kt). */
const OVERVIEW_MAX = 170
const OVERVIEW_CUT = 167
const SENTENCE_MIN = 90
/** Past twelve characters the text title steps down from 60 to 52. */
const LONG_TITLE = 12

function shortened(text: string): string {
  if (text.length <= OVERVIEW_MAX) return text
  const head = text.slice(0, OVERVIEW_CUT + 1)
  const end = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '))
  return end + 1 >= SENTENCE_MIN ? head.slice(0, end + 1) : `${text.slice(0, OVERVIEW_CUT).trimEnd()}…`
}

/* The TV's scrims in the page's colour (HomeHero.kt): across from the left where the copy sits, up from the
   foot, where the picture has fully given way to the page by the hero's last pixel, and a light one behind the
   header. The foot's fade is long and eased so the picture melts into the page rather than ending on a line. */
const SCRIMS = [
  'linear-gradient(to bottom, rgb(8 9 11 / .55) 0%, rgb(8 9 11 / 0) 22%)',
  'linear-gradient(to top, rgb(8 9 11) 0%, rgb(8 9 11) 4%, rgb(8 9 11 / .78) 14%, rgb(8 9 11 / .4) 28%, rgb(8 9 11 / .12) 40%, rgb(8 9 11 / 0) 52%)',
  'linear-gradient(to right, rgb(8 9 11) 0%, rgb(8 9 11) 26%, rgb(8 9 11 / .5) 40%, rgb(8 9 11 / 0) 62%)'
].join(', ')

/**
 * The home hero as the TV draws it (apps/tv-android home/HomeHero.kt): TMDB's backdrop across the whole
 * window, running on under the first row and fading out there, the title's logo art (its name when TMDB
 * has none), one meta line with the rating in gold, the overview in three lines, Play and Details, and at
 * the right "3 / 10", the line of dots and the two arrows. Slides turn every 7.6 s and hold while the
 * pointer is on the hero.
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

  const step = (by: number): void => {
    if (items.length === 0) return
    setIndex((i) => (((i + by) % items.length) + items.length) % items.length)
    setEpoch((value) => value + 1)
  }

  const item = items[index % Math.max(items.length, 1)]
  const height = 'h-[min(calc(var(--u)*840),84vh)]'

  if (loading || !item) {
    return (
      <section aria-busy="true" className={`relative -mt-[var(--header)] ${height} shrink-0`}>
        <div className="flex h-full flex-col justify-end gap-[calc(var(--u)*18)] px-[var(--pad)] pb-[calc(var(--u)*118)]">
          <span className="h-[calc(var(--u)*96)] w-[calc(var(--u)*420)] rounded-full bg-surf" />
          <span className="h-[calc(var(--u)*20)] w-[calc(var(--u)*300)] rounded-full bg-surf" />
          <span className="h-[calc(var(--u)*22)] w-[calc(var(--u)*680)] max-w-full rounded-full bg-surf" />
          <span className="h-[calc(var(--u)*22)] w-[calc(var(--u)*620)] max-w-full rounded-full bg-surf" />
        </div>
      </section>
    )
  }

  const art = logo(item.logo)
  const meta = [
    item.year,
    item.kind === 'tv' ? null : dur(item.runtime, t),
    item.genres.slice(0, 3).join(', ')
  ].filter(Boolean)
  const overview = shortened(item.overview.trim())
  const titleSize = item.title.length > LONG_TITLE ? 52 : 60

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('hero.region')}
      className={`relative -mt-[var(--header)] ${height} shrink-0`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* The art fades out by the hero's own foot, so the first row ("Son izlediklerin") starts below it on the page's ground. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div key={item.id} className="fadein absolute inset-0">
          <Art src={item.cover ?? backdrop(item.backdrop, 'w1280')} alt="" shape="fill" flat fallback={<TitleTone name={item.title} />} />
        </div>
        <div className="absolute inset-0" style={{ backgroundImage: SCRIMS }} />
      </div>

      <div className="relative z-3 flex h-full flex-col justify-end px-[var(--pad)] pb-[calc(var(--u)*94)]">
        <div key={item.id} className="fadein mb-[calc(var(--u)*24)] w-[min(calc(var(--u)*820),100%)]">
          {art ? (
            <img
              src={art}
              alt={item.title}
              draggable={false}
              className="block h-auto max-h-[calc(var(--u)*225)] w-auto max-w-[calc(var(--u)*610)] object-contain object-left"
            />
          ) : (
            <h1
              className="leading-[1.12] font-bold tracking-[-0.025em]"
              style={{ fontSize: `max(30px, calc(var(--u) * ${titleSize}))` }}
            >
              {item.title}
            </h1>
          )}

          <p className="mt-[calc(var(--u)*18)] text-[max(13px,calc(var(--u)*18))] font-medium text-tx">
            {item.rating > 0 ? <span className="text-gold">★ {score(item.rating, t)}&nbsp;&nbsp;&nbsp;</span> : null}
            {meta.join(' · ')}
          </p>

          {overview ? (
            <p className="mt-[calc(var(--u)*16)] line-clamp-3 w-[min(calc(var(--u)*640),100%)] text-[max(14px,calc(var(--u)*22))] leading-[1.77] font-medium text-white/70">
              {overview}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-[calc(var(--u)*10)]">
          {item.kind === 'tv' ? null : (
            <button type="button" onClick={() => onPlay(item)} className="btn-primary">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 4.5v15l12-7.5z" />
              </svg>
              {t('common.play')}
            </button>
          )}
          <button type="button" onClick={() => onOpen(item)} className={item.kind === 'tv' ? 'btn-primary is-plain' : 'btn-glass is-plain'}>
            {t('hero.details')}
          </button>

          {items.length > 1 ? (
            <div className="ml-auto flex items-center">
              <span className="mr-[calc(var(--u)*10)] text-[max(12px,calc(var(--u)*15))] font-medium text-white/55 tabular-nums">
                {index + 1} / {items.length}
              </span>
              <span aria-hidden="true" className="mr-[calc(var(--u)*16)] flex items-center gap-[calc(var(--u)*6)]">
                {items.map((slide, i) => (
                  <span
                    key={slide.id}
                    className={`block h-[max(2px,calc(var(--u)*3))] rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none ${
                      i === index ? 'w-[calc(var(--u)*40)] bg-tx' : 'w-[calc(var(--u)*18)] bg-white/14'
                    }`}
                  />
                ))}
              </span>
              <span className="flex gap-[calc(var(--u)*10)]">
                <button type="button" onClick={() => step(-1)} aria-label={t('hero.prev')} title={t('hero.prev')} className="btn-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M19 12H5M11 6l-6 6 6 6" />
                  </svg>
                </button>
                <button type="button" onClick={() => step(1)} aria-label={t('hero.next')} title={t('hero.next')} className="btn-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </button>
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
