import type { ReactNode } from 'react'
import { Art } from './Art'
import { Backdrop } from './Backdrop'

interface TitleStageProps {
  /** TMDB's backdrop path, when the title is known there. */
  backdropPath: string | null | undefined
  posterSrc: string | null
  logoSrc: string | null
  title: string
  /** The small line over the title: kind, seasons, year. */
  kicker?: ReactNode
  /** Score and genre chips, or the provider's facts. */
  meta?: ReactNode
  overview?: ReactNode
  /** İzle, the heart and the rest, in a row. */
  actions: ReactNode
  /** Under the buttons: a note, a progress line. */
  footer?: ReactNode
  /** TMDB is still being asked: placeholders hold the title's and overview's places. */
  loading?: boolean
}

function Skeleton({ className = '' }: { className?: string }): React.JSX.Element {
  return <span className={`block bg-white/8 motion-safe:animate-pulse ${className}`} aria-hidden="true" />
}

/**
 * The top of a provider title's page, laid out as the TV's title pages (boards 07 and 08): the backdrop
 * fading into the page behind a column with the kicker, the title's logo art or name, its meta, the
 * overview and the buttons, with the poster on the right.
 */
export function TitleStage({ backdropPath, posterSrc, logoSrc, title, kicker, meta, overview, actions, footer, loading }: TitleStageProps): React.JSX.Element {
  return (
    <section className="relative -mt-[var(--header)] overflow-hidden">
      <div className="absolute inset-y-0 right-0 w-[80%]">
        <Backdrop path={backdropPath} alt="" />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-ink)_24%,rgba(8,9,11,.7)_46%,rgba(8,9,11,.2)_72%),linear-gradient(0deg,var(--color-ink)_0%,rgba(8,9,11,.6)_26%,rgba(8,9,11,0)_55%),linear-gradient(180deg,rgba(8,9,11,.6)_0%,rgba(8,9,11,0)_20%)]"
      />
      <div className="shell relative flex items-start justify-between gap-10 px-[var(--pad)] pt-[clamp(120px,15vh,170px)] pb-10">
        <div className="flex max-w-[min(760px,100%)] min-w-0 flex-1 flex-col gap-4">
          {kicker ? <span className="text-[14px] font-semibold text-white/65">{kicker}</span> : null}
          {loading ? (
            <Skeleton className="h-[56px] w-[60%] rounded-[12px]" />
          ) : logoSrc ? (
            <img src={logoSrc} alt={title} className="max-h-[clamp(80px,11vh,130px)] max-w-[min(440px,80%)] self-start object-contain object-left" />
          ) : (
            <h1 className="text-[clamp(34px,3.2vw,60px)] leading-[1.04] font-bold tracking-[-0.03em]">{title}</h1>
          )}
          {meta ? <div className="flex flex-wrap items-center gap-2">{meta}</div> : null}
          {loading ? (
            <div className="flex max-w-[68ch] flex-col gap-2">
              <Skeleton className="h-3.5 w-full rounded-full" />
              <Skeleton className="h-3.5 w-[92%] rounded-full" />
              <Skeleton className="h-3.5 w-[64%] rounded-full" />
            </div>
          ) : overview ? (
            <p className="max-w-[68ch] text-[clamp(15px,0.95vw,18px)] leading-[1.55] text-white/82">{overview}</p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-3">{actions}</div>
          {footer}
        </div>
        <div className="hidden w-[clamp(200px,17vw,320px)] flex-none lg:block">
          <Art src={posterSrc} alt={title} shape="poster" className="rounded-[20px] shadow-[0_40px_80px_rgba(0,0,0,.6)]" />
        </div>
      </div>
    </section>
  )
}

/** A chip in a title's meta row: the score stands out, the rest are quiet. */
export function MetaChip({ children, strong }: { children: ReactNode; strong?: boolean }): React.JSX.Element {
  return (
    <span className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-[13.5px] ${strong ? 'bg-white/14 font-semibold' : 'bg-white/8 font-medium'}`}>
      {children}
    </span>
  )
}
