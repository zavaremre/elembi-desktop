import type { ReactNode } from 'react'

/** What the card's icon says: done, a fault, no network, a refusal or block, the TV, a new release, a match reminder. */
export type NoticeIcon = 'done' | 'alert' | 'offline' | 'lock' | 'cast' | 'update' | 'reminder'

export interface NoticeAction {
  label: string
  onClick: () => void
  /** Shown but not pressable yet, with the card saying when it will be (a pause still running). */
  disabled?: boolean
}

interface NoticeCardProps {
  icon?: NoticeIcon
  /** A title's poster, shown in place of the icon. */
  picture?: string | null
  /** A small line over the title naming what the notice is about. */
  caption?: string
  title: ReactNode
  /** The second line: what happened in full, or what to do. */
  message?: ReactNode
  /** Up to two buttons; the first is the strong one when there are two. */
  actions?: NoticeAction[]
  /** Drawn under the text: a countdown, a progress line. */
  children?: ReactNode
  /** A spinner in the icon's square, for something still under way. */
  busy?: boolean
  /** A small close button, for a notice that stays until it is sent away. */
  onClose?: () => void
  closeLabel?: string
  className?: string
  /**
   * `stacked`: everything centred in a roomy column (icon, title, text, then the buttons side by side), with no
   * edge, for an error that stands in for the picture or a part of a page (as the phones' NoticeCard). `page`: the
   * same column, larger and growing with the window (--u), for the one notice that stands in for a whole empty
   * page (PageProblem). Toasts keep the `row`.
   */
  layout?: 'row' | 'stacked' | 'page'
  /**
   * The title and text as a polite live region (`page` only), so a screen reader hears them once; what is drawn under
   * them (a countdown) and the buttons stay out of it.
   */
  live?: boolean
  /** The title's id (`page` only), for the region that holds the card. */
  titleId?: string
}

const GLYPHS: Record<NoticeIcon, ReactNode> = {
  done: <path d="m4.5 12.5 5 5 10-11" />,
  alert: (
    <>
      <path d="M12 5.5v8.5" />
      <path d="M12 18.5h.01" />
    </>
  ),
  offline: (
    <>
      <path d="M3 3l18 18" />
      <path d="M8.5 16.5a5 5 0 0 1 7 0" />
      <path d="M5 12.8a10 10 0 0 1 4-2.4" />
      <path d="M15 10.4a10 10 0 0 1 4 2.4" />
      <path d="M2 9.2a15 15 0 0 1 4.2-2.6" />
      <path d="M12 20h.01" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </>
  ),
  update: (
    <>
      <path d="M12 4v11" />
      <path d="m7 10.5 5 5 5-5" />
      <path d="M5 20h14" />
    </>
  ),
  reminder: (
    <>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </>
  ),
  cast: (
    <>
      <path d="M3 8V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-6" />
      <path d="M3 12a7 7 0 0 1 7 7M3 16a3 3 0 0 1 3 3" />
      <path d="M3 19.5h.01" strokeWidth="2.6" />
    </>
  )
}

/** The icon in its tinted square: white on glass for something done, the brand red for the rest. */
/* Good news sits on white glass; a fault, a block or anything to act on in the brand's red. */
const CALM: NoticeIcon[] = ['done', 'update', 'reminder']

type GlyphSize = 'row' | 'stacked' | 'page'

const GLYPH_BOX: Record<GlyphSize, string> = {
  row: 'h-10 w-10 rounded-[12px]',
  stacked: 'h-14 w-14 rounded-[16px]',
  page: 'h-[max(56px,calc(var(--u)*92))] w-[max(56px,calc(var(--u)*92))] rounded-[max(16px,calc(var(--u)*26))]'
}
/* The page size's glyph is drawn at 40 % of its square, so it grows with the window too. */
const GLYPH_PX: Record<Exclude<GlyphSize, 'page'>, number> = { row: 19, stacked: 24 }

export function NoticeGlyph({ icon, busy, size = 'row' }: { icon: NoticeIcon; busy?: boolean; size?: GlyphSize }): React.JSX.Element {
  const done = CALM.includes(icon)
  const box = GLYPH_BOX[size]
  if (busy) {
    return (
      <span aria-hidden="true" className={`grid ${box} flex-none place-items-center bg-white/14`}>
        <span className="h-4 w-4 rounded-full border-2 border-white/20 border-t-white motion-safe:animate-spin" />
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`grid ${box} flex-none place-items-center ${done ? 'bg-white/14 text-tx' : 'bg-live/16 text-live'}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={size === 'page' ? 'h-[40%] w-[40%]' : undefined}
        width={size === 'page' ? undefined : GLYPH_PX[size]}
        height={size === 'page' ? undefined : GLYPH_PX[size]}
      >
        {GLYPHS[icon]}
      </svg>
    </span>
  )
}

/**
 * Every message the app gives about something that happened, as on the phones (canvas board 24 design C,
 * elembi-mobile components/notice/NoticeCard.tsx): a dark glass card led by the poster of the title it is
 * about or an icon in a tinted square, a bold title with an optional small line over it and a second line
 * under it, and up to two buttons. Toasts, the line notice and the errors on the pages all draw this card.
 */
export function NoticeCard({
  icon = 'alert',
  picture,
  caption,
  title,
  message,
  actions = [],
  children,
  busy,
  onClose,
  closeLabel,
  className = '',
  layout = 'row',
  live = false,
  titleId
}: NoticeCardProps): React.JSX.Element {
  if (layout === 'page') {
    return (
      <div
        className={`mx-auto flex w-full max-w-[max(480px,calc(var(--u)*780))] flex-col items-center rounded-[max(24px,calc(var(--u)*36))] bg-[rgba(22,26,31,.72)] px-[max(32px,calc(var(--u)*72))] py-[max(40px,calc(var(--u)*76))] text-center shadow-[0_24px_60px_rgba(0,0,0,.35)] backdrop-blur-[36px] backdrop-saturate-[1.6] ${className}`}
      >
        <NoticeGlyph icon={icon} busy={busy} size="page" />
        <div role={live ? 'status' : undefined} aria-atomic={live ? true : undefined} className="flex flex-col items-center">
          {title ? (
            <h1 id={titleId} className="mt-[max(20px,calc(var(--u)*32))] max-w-[26ch] text-[max(21px,calc(var(--u)*38))] leading-[1.2] font-bold text-balance text-tx">{title}</h1>
          ) : null}
          {message ? (
            <div className="mt-[max(10px,calc(var(--u)*16))] max-w-[44ch] text-[max(15px,calc(var(--u)*22))] leading-[1.5] font-medium text-pretty text-tx2">
              {message}
            </div>
          ) : null}
        </div>
        {children}
        {actions.length ? (
          <div className="mt-[max(24px,calc(var(--u)*40))] flex flex-wrap justify-center gap-[max(10px,calc(var(--u)*16))]">
            {actions.slice(0, 2).map((action, i) => (
              <NoticeButton key={action.label} action={action} strong={i === 0} size="page" />
            ))}
          </div>
        ) : null}
      </div>
    )
  }
  if (layout === 'stacked') {
    return (
      <div
        className={`mx-auto flex w-full max-w-[440px] flex-col items-center rounded-[24px] bg-[rgba(22,26,31,.72)] px-8 py-10 text-center shadow-[0_24px_60px_rgba(0,0,0,.35)] backdrop-blur-[36px] backdrop-saturate-[1.6] ${className}`}
      >
        {picture ? (
          <img src={picture} alt="" aria-hidden="true" className="h-20 w-[54px] flex-none rounded-[9px] bg-surf2 object-cover" />
        ) : (
          <NoticeGlyph icon={icon} busy={busy} size="stacked" />
        )}
        {caption ? <p className="mt-5 text-[13px] font-semibold text-tx2">{caption}</p> : null}
        <h2 className={`${caption ? 'mt-1.5' : 'mt-5'} max-w-[34ch] text-[18px] leading-6 font-bold text-balance text-tx`}>{title}</h2>
        {message ? <div className="mt-2 max-w-[42ch] text-[14px] leading-[21px] font-medium text-pretty text-tx2">{message}</div> : null}
        {children}
        {actions.length ? (
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {actions.slice(0, 2).map((action, i) => (
              <NoticeButton key={action.label} action={action} strong={i === 0} size="stacked" />
            ))}
          </div>
        ) : null}
      </div>
    )
  }
  const stacked = actions.length > 1
  return (
    <div
      className={`w-full rounded-[20px] border border-white/14 bg-[rgba(22,26,31,.86)] py-3 pr-3.5 pl-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,.14),0_24px_60px_rgba(0,0,0,.5)] backdrop-blur-[36px] backdrop-saturate-[1.6] ${className}`}
    >
      <div className="flex items-center gap-3">
        {picture ? (
          <img src={picture} alt="" aria-hidden="true" className="h-14 w-[38px] flex-none rounded-[7px] bg-surf2 object-cover" />
        ) : (
          <NoticeGlyph icon={icon} busy={busy} />
        )}
        <div className="min-w-0 flex-1 py-0.5">
          {caption ? <p className="truncate text-[12.5px] font-semibold text-tx2">{caption}</p> : null}
          <p className="text-[14.5px] leading-5 font-bold text-tx">{title}</p>
          {message ? <div className="mt-0.5 text-[13px] leading-[18px] font-medium text-tx2">{message}</div> : null}
          {children}
        </div>
        {actions.length === 1 ? <NoticeButton action={actions[0]} strong={false} size="row" /> : null}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            title={closeLabel}
            className="grid h-8 w-8 flex-none place-items-center self-start rounded-full text-tx2 transition-colors hover:bg-white/10 hover:text-tx"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        ) : null}
      </div>
      {stacked ? (
        <div className="mt-2.5 flex flex-wrap gap-2 pl-[52px]">
          {actions.slice(0, 2).map((action, i) => (
            <NoticeButton key={action.label} action={action} strong={i === 0} size="row" />
          ))}
        </div>
      ) : null}
    </div>
  )
}

const BUTTON_SIZE: Record<GlyphSize, string> = {
  row: 'min-h-9 px-4 text-[13px]',
  stacked: 'min-h-11 px-6 text-[14px]',
  page: 'min-h-[max(44px,calc(var(--u)*66))] px-[max(24px,calc(var(--u)*40))] text-[max(15px,calc(var(--u)*21))]'
}

function NoticeButton({ action, strong, size }: { action: NoticeAction; strong: boolean; size: GlyphSize }): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={action.onClick}
      disabled={action.disabled}
      className={`flex flex-none items-center justify-center rounded-full font-bold transition-colors disabled:cursor-default disabled:opacity-45 ${BUTTON_SIZE[size]} ${
        strong ? 'bg-white text-ink enabled:hover:bg-white/88' : 'border border-white/22 text-tx enabled:hover:bg-white/10'
      }`}
    >
      {action.label}
    </button>
  )
}
