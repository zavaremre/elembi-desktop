import { useState, type Dispatch, type SetStateAction } from 'react'
import { useT } from '@/i18n'
import { useHeroRotation } from '@/hooks/useHeroRotation'
import { useMediaQuery } from '@/hooks/useMediaQuery'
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
  /** The viewer's own pause button, kept above Home for the same reason. */
  stopped: boolean
  onStopped: Dispatch<SetStateAction<boolean>>
  /** The live matches stand beside it, so the card is about two thirds as wide. */
  isNarrow: boolean
}

/** Past 170 characters the overview is cut, at its last full sentence when that keeps 90 (HomeHero.kt). */
const OVERVIEW_MAX = 170
const OVERVIEW_CUT = 167
const SENTENCE_MIN = 90
/** Past twelve characters the text title steps down from 52 to 44. */
const LONG_TITLE = 12

function shortened(text: string): string {
  if (text.length <= OVERVIEW_MAX) return text
  const head = text.slice(0, OVERVIEW_CUT + 1)
  const end = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '))
  return end + 1 >= SENTENCE_MIN ? head.slice(0, end + 1) : `${text.slice(0, OVERVIEW_CUT).trimEnd()}…`
}

/* The home board's two scrims ("02 · Vitrin"): up from the foot and across from the left, where the copy sits. They
   darken the picture without covering it, so the card keeps its own rounded edge all round; a little deeper than
   drawn there, so the copy stays above 4.5:1 on a white picture too. */
const SCRIMS = [
  'linear-gradient(180deg, transparent 34%, rgb(8 9 11 / .88))',
  'linear-gradient(90deg, rgb(8 9 11 / .62), transparent 72%)'
].join(', ')

/* How wide the picture is drawn, for the browser to pick a backdrop with enough pixels: the content width (at most
   1840 px) when the hero has the row to itself. Beside the matches the card is less wide than 16:9, so the
   picture is as wide as its height asks for (747 board px). */
const FULL_SIZES = 'min(90vw, 1840px)'
const NARROW_SIZES = 'min(70vw, 1328px)'
/* The logo's widest: 400 board px (heroLogo.ts), one board px being 1/1920 of the window and at most 1 px. */
const LOGO_SIZES = 'max(240px, min(21vw, 400px))'

/** The picture a slide draws: the provider's cover when TMDB does not know the title, else TMDB's backdrop in sizes. */
function slideArt(item: HeroSlide): { src: string | null; srcSet?: string } {
  if (item.cover) return { src: item.cover }
  return backdropSet(item.backdrop) ?? { src: null }
}

/**
 * The home hero (apps/tv-android home/HomeHero.kt) as the board's rounded card, filling the box the page gives it:
 * the picture edge to edge, the title's logo art (its name when TMDB has none), one meta line with the rating in
 * gold, the overview in up to three lines, Play and Details, and at the right a glass pill with "3 / 10", pause and
 * the two arrows. Slides turn every 7.6 s and hold while the pointer or focus is on the hero, while the viewer has
 * paused them, and while Home is out of sight.
 */
export function Hero({ items, loading, onPlay, onOpen, paused, slide, onSlide, stopped, onStopped, isNarrow }: HeroProps): React.JSX.Element {
  const t = useT()
  const [held, setHeld] = useState(false)
  /* Nothing turns by itself with less motion asked for, so there is nothing to pause. */
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)')
  /* The logo's shape (width / height), read from the file once it loads: its box depends on it (heroLogoBox). */
  const [logoShape, setLogoShape] = useState<{ src: string; ratio: number } | null>(null)
  const { index, step } = useHeroRotation({ count: items.length, running: !held && !paused && !stopped, slide, onSlide })

  const item = items[index]
  const card = 'relative h-full min-w-0'
  /* The copy's inset from the card's edge (36 and 34 px at 1440). */
  const inset = 'px-[max(26px,calc(var(--u)*48))] pb-[max(24px,calc(var(--u)*45.33))]'
  const sizes = isNarrow ? NARROW_SIZES : FULL_SIZES

  if (loading || !item) {
    return (
      <section aria-busy="true" className={`${card} rounded-[var(--radius-hero)] bg-surf`}>
        <div className={`flex h-full flex-col justify-end gap-[calc(var(--u)*18)] ${inset}`}>
          <span className="h-[calc(var(--u)*80)] w-[calc(var(--u)*300)] rounded-full bg-surf2" />
          <span className="h-[calc(var(--u)*20)] w-[calc(var(--u)*300)] rounded-full bg-surf2" />
          <span className="h-[calc(var(--u)*22)] w-[calc(var(--u)*600)] max-w-full rounded-full bg-surf2" />
          <span className="mb-[calc(var(--u)*28)] h-[calc(var(--u)*22)] w-[calc(var(--u)*520)] max-w-full rounded-full bg-surf2" />
          <span className="h-[max(38px,calc(var(--u)*60))] w-[calc(var(--u)*300)] rounded-full bg-surf2" />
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
  const pauseLabel = t(stopped ? 'hero.resume' : 'hero.pause')
  const titleSize = item.title.length > LONG_TITLE ? 44 : 52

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
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[var(--radius-hero)]">
        <div key={item.id} className="fadein absolute inset-0">
          <Art
            src={picture.src}
            srcSet={picture.srcSet}
            sizes={sizes}
            priority
            anchor="upper"
            alt=""
            shape="fill"
            flat
            fallback={<TitleTone name={item.title} />}
          />
        </div>
        <div className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]" style={{ backgroundImage: SCRIMS }} />
      </div>
      {nextPicture?.src ? (
        <img
          key={`next-${next?.id}`}
          src={nextPicture.src}
          srcSet={nextPicture.srcSet}
          sizes={nextPicture.srcSet ? sizes : undefined}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="hidden"
        />
      ) : null}
      {nextLogo ? (
        <img key={`next-logo-${next?.id}`} src={nextLogo.src} srcSet={nextLogo.srcSet} sizes={LOGO_SIZES} alt="" aria-hidden="true" className="hidden" />
      ) : null}

      <div className={`relative z-3 flex h-full flex-col justify-end ${inset}`}>
        <div key={item.id} className="fadein mb-[calc(var(--u)*29.33)] w-[min(max(400px,calc(var(--u)*613.33)),100%)]">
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
              className={`block object-contain object-left-bottom ${shapeKnown ? '' : 'opacity-0'}`}
              style={{ width: `calc(var(--u) * ${logoBox.width})`, height: `calc(var(--u) * ${logoBox.height})` }}
            />
          ) : (
            <h1
              className="line-clamp-2 leading-[1.12] font-semibold tracking-[-0.025em]"
              style={{ fontSize: `max(26px, calc(var(--u) * ${titleSize}))` }}
            >
              {item.title}
            </h1>
          )}

          <p className="mt-[calc(var(--u)*26.67)] flex items-center gap-[calc(var(--u)*16)] text-[max(13px,calc(var(--u)*18.67))] leading-[1.43] font-medium text-tx">
            {item.rating > 0 ? (
              <span className="flex flex-none items-center gap-[calc(var(--u)*8)] font-semibold">
                <svg className="h-[max(12px,calc(var(--u)*18.67))] w-[max(12px,calc(var(--u)*18.67))] text-gold" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.3l-5.9 3.2 1.2-6.5L2.5 9.4l6.6-.9z" />
                </svg>
                {score(item.rating, t)}
              </span>
            ) : null}
            <span className="min-w-0 truncate">{meta.join(' · ')}</span>
          </p>

          {overview ? (
            <p className="mt-[calc(var(--u)*13.33)] line-clamp-3 text-[max(13.5px,calc(var(--u)*20))] leading-[1.6] text-white/85">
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
            <div className="hero-pager ml-auto">
              <span className="mr-[calc(var(--u)*13.33)] whitespace-nowrap tabular-nums">
                {index + 1} / {items.length}
              </span>
              {isStill ? null : (
                <button type="button" onClick={() => onStopped((value) => !value)} aria-label={pauseLabel} title={pauseLabel}>
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    {stopped ? <path d="M8 5.5v13l10.5-6.5z" /> : <path d="M8 6h2.2v12H8zM13.8 6H16v12h-2.2z" />}
                  </svg>
                </button>
              )}
              <button type="button" onClick={() => step(-1)} aria-label={t('hero.prev')} title={t('hero.prev')}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m15 6-6 6 6 6" />
                </svg>
              </button>
              <button type="button" onClick={() => step(1)} aria-label={t('hero.next')} title={t('hero.next')}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m9 6 6 6-6 6" />
                </svg>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
