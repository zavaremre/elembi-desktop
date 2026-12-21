import { useState, type Dispatch, type SetStateAction } from 'react'
import { useT } from '@/i18n'
import { useHeroRotation } from '@/hooks/useHeroRotation'
import { Art } from './Art'
import { TitleTone } from './TitleTone'
import { dur, score } from '@/lib/fmt'
import { backdropSet, logoSet } from '@/lib/img'
import { LOGO_DEFAULT_RATIO, heroLogoBox } from '@/lib/heroLogo'
import type { HeroSlide } from '@/lib/heroSlides'

interface HeroProps {
  items: HeroSlide[]
  loading: boolean
  /** Plays the title the provider carries: a film starts, a series opens its episodes. */
  onPlay: (item: HeroSlide) => void
  onOpen: (item: HeroSlide) => void
  /** The player or a dialog covers Home, or the window is out of sight: the slide stands still. */
  paused: boolean
  /** The slide shown, kept above Home so it is still there when the viewer comes back. */
  slide: number
  onSlide: Dispatch<SetStateAction<number>>
}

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

/* The scrims in the page's colour (HomeHero.kt): across from the left where the copy sits, and up from the foot,
   where the picture has fully given way to the page by the card's last pixel. The foot's fade is long and eased so
   the picture melts into the page rather than ending on a line. Inside the card the left one is lighter than the
   TV's full-window one (solid to 26 %): a solid band there would hide the card's own rounded left edge
   (Emre, 2026-12-21: the hero sits inside a rounded card, the picture filling it edge to edge). */
const SCRIMS = [
  'linear-gradient(to top, rgb(8 9 11) 0%, rgb(8 9 11) 4%, rgb(8 9 11 / .78) 14%, rgb(8 9 11 / .4) 28%, rgb(8 9 11 / .12) 40%, rgb(8 9 11 / 0) 52%)',
  'linear-gradient(to right, rgb(8 9 11 / .9) 0%, rgb(8 9 11 / .78) 22%, rgb(8 9 11 / .45) 40%, rgb(8 9 11 / 0) 64%)'
].join(', ')

/* How wide the card is drawn, for the browser to pick a backdrop with enough pixels: the content width (the
   window less the gutters, at most 1840 px). */
const CARD_SIZES = 'min(87.5vw, 1840px)'
/* The logo's widest: 480 board px (one board px being 1/1920 of the window, up to 1 px), and never over a quarter
   of the window, which keeps it under about 30 % of the card at 1024. */
const LOGO_SIZES = 'min(25vw, 480px)'

/** The picture a slide draws: the provider's cover when TMDB does not know the title, else TMDB's backdrop in sizes. */
function slideArt(item: HeroSlide): { src: string | null; srcSet?: string } {
  if (item.cover) return { src: item.cover }
  return backdropSet(item.backdrop) ?? { src: null }
}

/**
 * The home hero (apps/tv-android home/HomeHero.kt) as a card within the page's content width, under the header:
 * rounded corners clipping the picture, which melts into the page at its foot, the title's logo art (its name when TMDB
 * has none), one meta line with the rating in gold, the overview in three lines, Play and Details, and at
 * the right "3 / 10", the line of dots and the two arrows. Slides turn every 7.6 s and hold while the
 * pointer or focus is on the hero, and while Home is out of sight.
 */
export function Hero({ items, loading, onPlay, onOpen, paused, slide, onSlide }: HeroProps): React.JSX.Element {
  const t = useT()
  const [held, setHeld] = useState(false)
  /* The logo's shape (width / height), read from the file once it loads: its box depends on it (heroLogoBox). */
  const [logoShape, setLogoShape] = useState<{ src: string; ratio: number } | null>(null)
  const { index, step } = useHeroRotation({ count: items.length, running: !held && !paused, slide, onSlide })

  const item = items[index]
  /* The card ends where the full-window hero used to (840 board px or 84 % of the window, header included), so
     the first row stays where it was. */
  const height = 'h-[calc(min(calc(var(--u)*840),84vh)-var(--header))]'
  const card = `relative mx-[var(--pad)] ${height} shrink-0`
  /* The copy's inset from the card's edge. */
  const inset = 'px-[max(28px,calc(var(--u)*64))]'

  if (loading || !item) {
    return (
      <section aria-busy="true" className={card}>
        <div className={`flex h-full flex-col justify-end gap-[calc(var(--u)*18)] ${inset} pb-[calc(var(--u)*118)]`}>
          <span className="h-[calc(var(--u)*96)] w-[calc(var(--u)*420)] rounded-full bg-surf" />
          <span className="h-[calc(var(--u)*20)] w-[calc(var(--u)*300)] rounded-full bg-surf" />
          <span className="h-[calc(var(--u)*22)] w-[calc(var(--u)*680)] max-w-full rounded-full bg-surf" />
          <span className="h-[calc(var(--u)*22)] w-[calc(var(--u)*620)] max-w-full rounded-full bg-surf" />
        </div>
      </section>
    )
  }

  const art = logoSet(item.logo)
  const shapeKnown = art !== null && logoShape?.src === art.src
  const logoBox = heroLogoBox(shapeKnown ? logoShape.ratio : LOGO_DEFAULT_RATIO)
  const picture = slideArt(item)
  /* Only the next slide is fetched ahead, so its sharp picture is there when it turns; no other slide is asked for. */
  const next = items.length > 1 ? items[(index + 1) % items.length] : null
  const nextPicture = next ? slideArt(next) : null
  const nextLogo = next ? logoSet(next.logo) : null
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
      className={card}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {/* The art fades out by the card's own foot, so the first row ("Son izlediklerin") starts below it on the page's ground. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[var(--radius-bento)]"
      >
        <div key={item.id} className="fadein absolute inset-0">
          <Art
            src={picture.src}
            srcSet={picture.srcSet}
            sizes={CARD_SIZES}
            priority
            alt=""
            shape="fill"
            flat
            fallback={<TitleTone name={item.title} />}
          />
        </div>
        <div className="absolute inset-0" style={{ backgroundImage: SCRIMS }} />
      </div>
      {nextPicture?.src ? (
        <img
          key={`next-${next?.id}`}
          src={nextPicture.src}
          srcSet={nextPicture.srcSet}
          sizes={nextPicture.srcSet ? CARD_SIZES : undefined}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="hidden"
        />
      ) : null}
      {nextLogo ? (
        <img key={`next-logo-${next?.id}`} src={nextLogo.src} srcSet={nextLogo.srcSet} sizes={LOGO_SIZES} alt="" aria-hidden="true" className="hidden" />
      ) : null}

      <div className={`relative z-3 flex h-full flex-col justify-end ${inset} pb-[calc(var(--u)*88)]`}>
        <div key={item.id} className="fadein mb-[calc(var(--u)*24)] w-[min(calc(var(--u)*820),100%)]">
          {art ? (
            <img
              src={art.src}
              srcSet={art.srcSet}
              sizes={LOGO_SIZES}
              alt={item.title}
              draggable={false}
              onLoad={(event) => {
                const { naturalWidth, naturalHeight } = event.currentTarget
                if (naturalWidth > 0 && naturalHeight > 0) setLogoShape({ src: art.src, ratio: naturalWidth / naturalHeight })
              }}
              /* Hidden until its shape is known, so a logo never shows at the wrong size and then jumps. */
              className={`block max-w-[25vw] object-contain object-left-bottom ${shapeKnown ? '' : 'opacity-0'}`}
              style={{ width: `calc(var(--u) * ${logoBox.width})`, height: `calc(var(--u) * ${logoBox.height})` }}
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
