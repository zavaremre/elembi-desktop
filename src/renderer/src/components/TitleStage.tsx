import type { ReactNode } from 'react'
import type { VersionCard } from '@/lib/versions'
import { Art } from './Art'
import { TitleArt } from './TitleArt'
import { TitleLogo } from './TitleLogo'
import { TitleTone } from './TitleTone'

interface TitleStageProps {
  /** The picture behind the page: TMDB's backdrop, the poster only where TMDB has none. */
  stageSrc: string | null
  /** The poster at the right (films and series); null draws the typographic poster once settled. */
  posterSrc?: string | null
  /** TMDB's path of the title's logo, when it has one. */
  logo: string | null | undefined
  title: string
  /** The small line over the title: kind, year, length. */
  kicker: (string | null | undefined)[]
  /** TMDB's (or the panel's) score, formatted, as the first chip. */
  rating?: string | null
  genres: string[]
  plot?: string | null
  /** Between the plot and the actions: a film's versions, a credit. */
  extra?: ReactNode
  /** Play, Trailer, the heart. */
  actions: ReactNode
  /** Under the actions: a note when TMDB does not know the title, where else it streams. */
  footer?: ReactNode
  /** The title itself is still being read: still bars hold the places of its words and buttons. */
  loading?: boolean
  /** TMDB is still on the way: bars hold the plot's lines. */
  detailsLoading?: boolean
  /**
   * The provider's entry, for a title without artwork: its typographic poster stands in for the poster and
   * its tone for the picture behind the page, once TMDB has answered.
   */
  art?: { name: string; kind: 'vod' | 'series' }
}

/* Board P07 and Apple TV's title head (apps/native/src/tv/TvTitleHead.tsx): the poster blurred across the page,
   so behind the words it reads as the poster's colours fading into the page rather than as a picture, and one
   shade down the page into its colour. */
const BLUR = 'blur(calc(var(--u) * 60))'
const SHADE = 'linear-gradient(to bottom, rgb(8 9 11 / .25) 0%, rgb(8 9 11 / .55) 45%, rgb(8 9 11) 100%)'

function Bar({ w, h }: { w: number; h: number }): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className="block max-w-full rounded-full bg-surf motion-safe:animate-pulse"
      style={{ width: `calc(var(--u) * ${w})`, height: `calc(var(--u) * ${h})` }}
    />
  )
}

/**
 * The top of a film's or series' page as the TV draws it (apps/tv-android detail/TitleHead.kt, boards P07
 * and P08): the title's art behind the page, dimmed into it, and over it a 940 px column with the facts
 * line, the title (TMDB's logo art, else the name in 60 px), the score and genres as chips, the plot in
 * four lines, the page's own block and the actions; the poster stands at the right.
 */
export function TitleStage({ stageSrc, posterSrc, logo, title, kicker, rating, genres, plot, extra, actions, footer, loading, detailsLoading, art }: TitleStageProps): React.JSX.Element {
  const blurred = posterSrc || stageSrc || undefined
  const settled = !loading && !detailsLoading
  const facts = kicker.filter((part): part is string => Boolean(part))
  const chip = 'flex h-[max(28px,calc(var(--u)*38))] items-center rounded-full px-[calc(var(--u)*14)] text-[max(12.5px,calc(var(--u)*17))]'

  return (
    // As tall as what it holds: a full window's height left a screenful of empty fade under the buttons before
    // the cast. The art still fades into the page by the stage's foot.
    <section className="relative -mt-[var(--header)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_75%_75%_at_68%_34%,var(--color-surf),var(--color-ink))]">
        {blurred ? (
          <img
            key={blurred}
            src={blurred}
            alt=""
            draggable={false}
            className="fadein absolute inset-0 h-full w-full object-cover"
            style={{ filter: BLUR, opacity: 0.75, transform: 'scale(1.2)' }}
          />
        ) : art && settled ? (
          <div className="fadein absolute inset-0 opacity-75">
            <TitleTone name={art.name} />
          </div>
        ) : null}
        <div className="absolute inset-0" style={{ backgroundImage: SHADE }} />
      </div>

      <div className="relative flex items-start gap-[calc(var(--u)*40)] px-[var(--pad)] pt-[calc(var(--header)+var(--u)*56)] pb-[calc(var(--u)*90)]">
        {loading ? (
          <div aria-busy="true" className="flex w-[min(calc(var(--u)*940),100%)] flex-col gap-[calc(var(--u)*18)]">
            <Bar w={260} h={20} />
            <Bar w={520} h={160} />
            <Bar w={380} h={38} />
            <Bar w={780} h={22} />
            <Bar w={720} h={22} />
            <Bar w={520} h={22} />
            <span className="mt-[calc(var(--u)*8)] flex gap-[calc(var(--u)*12)]">
              <Bar w={160} h={64} />
              <Bar w={64} h={64} />
            </span>
          </div>
        ) : (
          <div className="flex w-[min(calc(var(--u)*940),100%)] min-w-0 flex-col gap-[calc(var(--u)*18)]">
            {facts.length ? <span className="text-[max(12.5px,calc(var(--u)*17))] font-semibold text-white/55">{facts.join(' · ')}</span> : null}
            {/* The title's box keeps its height whichever is shown, so nothing moves when the logo arrives. */}
            <span className="flex h-[calc(var(--u)*160)] min-h-[96px] items-center">
              <TitleLogo path={logo} title={title} className="max-h-full max-w-[min(calc(var(--u)*520),100%)] object-contain object-left">
                <h1 className="clamped-title line-clamp-2 text-[max(34px,calc(var(--u)*60))] leading-[1.08] font-bold tracking-[-0.03em]">{title}</h1>
              </TitleLogo>
            </span>
            {rating || genres.length ? (
              <span className="flex flex-wrap gap-[calc(var(--u)*10)]">
                {rating ? <span className={`${chip} bg-white/14 font-semibold`}>★ {rating}</span> : null}
                {genres.slice(0, 3).map((genre) => (
                  <span key={genre} className={`${chip} bg-white/10 font-medium`}>
                    {genre}
                  </span>
                ))}
              </span>
            ) : null}
            {plot ? (
              <p className="line-clamp-4 w-[min(calc(var(--u)*820),100%)] text-[max(14.5px,calc(var(--u)*22))] leading-[1.77] text-white/82">{plot}</p>
            ) : detailsLoading ? (
              <span className="flex flex-col gap-[calc(var(--u)*14)]">
                <Bar w={780} h={22} />
                <Bar w={720} h={22} />
                <Bar w={520} h={22} />
              </span>
            ) : null}
            {extra}
            <div className="mt-[calc(var(--u)*8)] flex flex-wrap items-center gap-[calc(var(--u)*12)]">{actions}</div>
            {footer}
          </div>
        )}
        {posterSrc !== undefined ? (
          /* From a 900 px window: at 1024 (Tailwind's lg) a window of about 1000 px had no poster at all. */
          <div className="ml-auto hidden w-[calc(var(--u)*400)] flex-none min-[900px]:block">
            <Art
              src={loading ? null : posterSrc}
              alt={title}
              shape="box"
              flat
              className="aspect-[2/3] w-full rounded-[var(--radius-bento)] shadow-[0_24px_48px_rgba(0,0,0,.55)]"
              fallback={art && settled ? <TitleArt name={art.name} kind={art.kind} /> : null}
            />
          </div>
        ) : null}
      </div>
    </section>
  )
}

/** A title's copies at the provider (Bento P07 "Versions"): the one Play opens is white. */
export function VersionCards({
  heading,
  versions,
  picked,
  onPick
}: {
  heading: string
  versions: VersionCard[]
  picked: number
  onPick: (id: number) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-[calc(var(--u)*12)] pt-[calc(var(--u)*10)]">
      <span className="text-[max(12.5px,calc(var(--u)*17))] font-semibold text-white/55">{heading}</span>
      <span className="flex flex-wrap gap-[calc(var(--u)*12)]">
        {versions.map((version) => {
          const chosen = version.id === picked
          return (
            <button
              key={version.id}
              type="button"
              onClick={() => onPick(version.id)}
              aria-pressed={chosen}
              className={`group/version flex h-[max(46px,calc(var(--u)*64))] max-w-full flex-col justify-center rounded-[calc(var(--u)*20)] px-[calc(var(--u)*22)] text-left transition-[background-color,transform] duration-150 hover:scale-[1.035] ${
                chosen ? 'bg-white/90' : 'border border-white/30 bg-white/10 hover:bg-white/20'
              }`}
            >
              <span className={`max-w-full truncate text-[max(13px,calc(var(--u)*18))] font-bold ${chosen ? 'text-ink' : 'text-tx'}`}>{version.label}</span>
              {version.sub ? (
                <span className={`max-w-full truncate text-[max(11px,calc(var(--u)*14))] font-semibold ${chosen ? 'text-ink/55' : 'text-white/55 group-hover/version:text-white/75'}`}>{version.sub}</span>
              ) : null}
            </button>
          )
        })}
      </span>
    </div>
  )
}
