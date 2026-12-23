import { useState, type ReactNode } from 'react'
import { Art } from '../Art'
import { BlurredGround } from '../BlurredGround'
import { TitleLogo } from '../TitleLogo'
import { TitleTone } from '../TitleTone'
import { BackPill } from './BackPill'
import { FactsLine } from './FactsLine'
import { backdropSet } from '@/lib/img'

/** What heads a title's page: its art, its name and the line of facts under it. */
export interface TitleHead {
  title: string
  /** TMDB's path of the title's logo, when it has one. */
  logo: string | null | undefined
  /** TMDB's path of the wide picture. */
  backdrop: string | null | undefined
  /** An address: TMDB's poster, else the provider's cover. */
  poster: string | null
  /** The provider's name (or the title), whose tone fills the card when there is no picture at all. */
  toneName: string
  rating: string | null
  facts: readonly (string | null | undefined)[]
}

interface BackdropCardProps {
  /** `film`: the words one under another; `series`: the name at the left, the buttons at the right (its card is shallower in words). */
  layout: 'film' | 'series'
  /** Null while the title is still being read: bars hold the places of its words. */
  head: TitleHead | null
  actions: ReactNode
  /** Under the buttons: that TMDB does not know the title. */
  note?: ReactNode
  /** Null at the start of the trail, where there is nowhere to go back to. */
  onBack: (() => void) | null
  /** At the picture's top right, only while it fills the card: a poster on its own stands there. */
  corner?: ReactNode
  className?: string
}

const SIZES = '(min-width: 1728px) 1150px, 67vw'
const PLAIN_SHADE = 'linear-gradient(0deg, rgb(8 9 11 / .82) 0%, rgb(8 9 11 / .5) 60%, rgb(8 9 11 / .3) 100%)'

/** The picture a title's page opens with, carrying the way back, the title's logo, its facts and its buttons. */
export function BackdropCard({ layout, head, actions, note, onBack, corner, className = '' }: BackdropCardProps): React.JSX.Element {
  /* Which picture would not load rather than that one did, so the next title's gets its own try. */
  const [failedWide, setFailedWide] = useState<string | null>(null)
  const [failedPoster, setFailedPoster] = useState<string | null>(null)
  const wide = head?.backdrop && head.backdrop !== failedWide ? backdropSet(head.backdrop) : null
  const poster = head?.poster && head.poster !== failedPoster ? head.poster : null

  return (
    <section className={`title-stage is-${layout} ${className}`} aria-busy={head ? undefined : true}>
      {head && wide ? (
        <>
          <Art src={wide.src} srcSet={wide.srcSet} sizes={SIZES} priority alt="" shape="fill" anchor="upper" flat onError={() => setFailedWide(head.backdrop ?? null)} />
          <div aria-hidden="true" className="title-stage-shade" />
        </>
      ) : null}
      {head && !wide ? (
        <>
          <BlurredGround src={poster} shade={PLAIN_SHADE}>
            <TitleTone name={head.toneName} />
          </BlurredGround>
          {/* A poster alone cannot fill a wide card without losing its middle, so it stands whole on its own colours. */}
          {poster ? <Art src={poster} alt="" shape="box" flat className="title-stage-poster" onError={() => setFailedPoster(poster)} /> : null}
        </>
      ) : null}

      {onBack ? <BackPill onBack={onBack} /> : null}
      {head && wide ? corner : null}

      <div className="title-stage-words">
        <div className="title-stage-name">
          {head ? (
            <>
              <h1>
                <TitleLogo path={head.logo} title={head.title} className="title-stage-logo">
                  <span className="clamped-title title-stage-type">{head.title}</span>
                </TitleLogo>
              </h1>
              <FactsLine rating={head.rating} facts={head.facts} />
            </>
          ) : (
            <>
              <span aria-hidden="true" className="block h-[calc(var(--u)*96)] w-[calc(var(--u)*400)] max-w-full rounded-[calc(var(--u)*20)] bg-white/8 motion-safe:animate-pulse" />
              <span aria-hidden="true" className="block h-[21px] w-[calc(var(--u)*360)] max-w-full rounded-full bg-white/8 motion-safe:animate-pulse" />
            </>
          )}
        </div>
        <div className="title-stage-actions">{actions}</div>
        {note}
      </div>
    </section>
  )
}
