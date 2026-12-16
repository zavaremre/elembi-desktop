import { Art } from './Art'
import { NoticeCard } from './NoticeCard'
import { useT } from '@/i18n'
import { useRailScroll } from '@/hooks/useRailScroll'
import type { ReactNode } from 'react'

interface RowProps {
  title: string
  meta?: string
  /** No longer shown: the TV has no second line under a row's heading. */
  tagline?: string
  action?: string
  onAction?: () => void
  loading?: boolean
  error?: string | null
  empty?: string
  skeleton?: 'poster' | 'still'
  children: ReactNode
}

const SKELETON_COUNT = 8

/**
 * A row as the TV draws it (apps/tv-android home/RowView.kt): a 26 px heading with its count in grey
 * capitals beside it, then the rail. A row with more behind it ends in a "See all" card, where the TV puts
 * it, rather than a link in the heading. The tagline is the desktop's older second line and is no longer
 * shown.
 */
export function Row({
  title,
  meta,
  action,
  onAction,
  loading,
  error,
  empty,
  skeleton = 'poster',
  children
}: RowProps): React.JSX.Element {
  const t = useT()
  const rail = useRailScroll()

  return (
    <section className="group/row relative pb-[calc(var(--u)*28)]">
      <div className="flex items-baseline gap-[calc(var(--u)*14)] px-[var(--pad)] pb-[calc(var(--u)*4)]">
        <h2 className="section-title">{title}</h2>
        {meta ? <span className="section-meta">{meta}</span> : null}
      </div>

      {error ? (
        <div className="max-w-[min(560px,100%)] px-[var(--pad)] py-[calc(var(--u)*16)]">
          <NoticeCard icon="alert" title={t('row.errorTitle')} message={error} />
        </div>
      ) : loading ? (
        <div className="scroller" aria-busy="true">
          {Array.from({ length: SKELETON_COUNT }, (_, i) => (
            <div
              key={`skeleton-${i}`}
              className={skeleton === 'poster' ? 'w-[var(--poster-w)]' : 'w-[var(--wide-w)]'}
            >
              <Art src={null} alt="" shape={skeleton} className="opacity-30" />
            </div>
          ))}
        </div>
      ) : empty ? (
        <p className="px-[var(--pad)] py-[calc(var(--u)*16)] text-[max(13px,calc(var(--u)*18))] font-medium text-tx3">{empty}</p>
      ) : (
        <div className="relative">
          <div ref={rail.ref} className="scroller">
            {children}
            {action && onAction ? <SeeAllCard label={action} onClick={onAction} /> : null}
          </div>
          <RailArrow side="left" show={rail.canLeft} onClick={() => rail.scroll(-1)} />
          <RailArrow side="right" show={rail.canRight} onClick={() => rail.scroll(1)} />
        </div>
      )}
    </section>
  )
}

/** The TV's last card of a row with more behind it (cards/SeeAllCard.kt): a poster-sized tile, an arrow, "See all". */
function SeeAllCard({ label, onClick }: { label: string; onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} className="group/see block w-[var(--poster-w)] text-left">
      <span className="lift grid aspect-[2/3] w-full place-items-center rounded-[calc(var(--u)*14)] border border-white/10 bg-ink2 transition-[transform,box-shadow] duration-150 group-hover/see:scale-[1.035] group-hover/see:shadow-[0_0_0_calc(var(--u)*4)_#fff]">
        <span className="flex flex-col items-center gap-[calc(var(--u)*14)]">
          <span className="grid h-[calc(var(--u)*52)] w-[calc(var(--u)*52)] min-h-9 min-w-9 place-items-center rounded-full border border-white/30 bg-white/10">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
          <span className="text-[max(12px,calc(var(--u)*15))] font-bold">{label}</span>
        </span>
      </span>
    </button>
  )
}

/**
 * Sits over the rail's faded edge. Hidden until the row is hovered or the
 * button itself is focused, so a keyboard can still reach it.
 */
function RailArrow({
  side,
  show,
  onClick
}: {
  side: 'left' | 'right'
  show: boolean
  onClick: () => void
}): React.JSX.Element | null {
  const t = useT()
  if (!show) return null
  const left = side === 'left'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={left ? t('rail.prev') : t('rail.next')}
      /* Not gated behind a breakpoint: these are the only way to move a rail
         with a mouse, so a narrow window must not take them away. */
      className={`absolute top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-glass-line bg-[rgba(30,34,40,.72)] text-tx opacity-0 shadow-[inset_0_1px_0_rgba(255,255,255,.2),0_10px_30px_rgba(0,0,0,.5)] backdrop-blur-[24px] transition-[opacity,background-color] duration-200 hover:bg-[rgba(60,64,70,.85)] focus-visible:opacity-100 group-hover/row:opacity-100 ${
        left ? 'left-[calc(var(--pad)-22px)]' : 'right-[calc(var(--pad)-22px)]'
      }`}
    >
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" aria-hidden="true">
        <path d={left ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
      </svg>
    </button>
  )
}
