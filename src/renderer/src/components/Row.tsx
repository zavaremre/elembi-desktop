import { Art } from './Art'
import { NoticeCard } from './NoticeCard'
import { useT } from '@/i18n'
import { useRailScroll } from '@/hooks/useRailScroll'
import type { ReactNode } from 'react'

interface RowProps {
  title: string
  meta?: string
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

/** Section shell for every horizontal rail: heading, state line and the scroller itself. */
export function Row({
  title,
  meta,
  tagline,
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
    <section className="group/row relative mb-9 min-[1800px]:mb-11">
      <div className="flex items-baseline gap-3 px-[var(--pad)] pb-3.5">
        <h2 className="section-title">{title}</h2>
        {meta ? <span className="text-[13px] font-medium text-tx3 tabular-nums">{meta}</span> : null}
        {tagline ? <span className="hidden text-[13px] font-medium text-tx3 lg:inline">· {tagline}</span> : null}
        {action ? (
          <button
            type="button"
            onClick={onAction}
            className="ml-auto flex items-center gap-1 rounded-full px-2 py-1 text-[13.5px] font-medium text-tx2 transition-colors hover:text-tx"
          >
            {action}
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </button>
        ) : null}
      </div>

      {error ? (
        <div className="max-w-[min(560px,100%)] px-[var(--pad)]">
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
        <p className="px-[var(--pad)] text-[14px] font-medium text-tx3">{empty}</p>
      ) : (
        <div className="relative">
          <div ref={rail.ref} className="scroller">
            {children}
          </div>
          <RailArrow side="left" show={rail.canLeft} onClick={() => rail.scroll(-1)} />
          <RailArrow side="right" show={rail.canRight} onClick={() => rail.scroll(1)} />
        </div>
      )}
    </section>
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
