import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '@/i18n'

interface TrailerModalProps {
  youtubeKey: string
  title: string
  onClose: () => void
}

/**
 * Trailers play in YouTube's own embedded player; the stream player stays for the provider. Drawn on the page's
 * body: a button inside a picture card opens it, and the card's own layers would keep it under the cards beside it.
 */
export function TrailerModal({ youtubeKey, title, onClose }: TrailerModalProps): React.JSX.Element {
  const t = useT()
  const close = useRef<HTMLButtonElement>(null)

  /* The keyboard starts at the close button, a Tab away from YouTube's own controls, and goes back where it was. */
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    close.current?.focus()
    return () => before?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="win-clip fixed inset-0 z-90 grid place-items-center bg-ink/85 p-6 backdrop-blur-[6px]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('trailer.of', { title })}
        className="w-full max-w-[1100px] overflow-hidden rounded-[18px] border border-white/12 bg-black shadow-[0_40px_90px_-30px_rgba(0,0,0,.95)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="text-14 font-semibold text-tx3">{t('detail.trailer')}</span>
          <span className="truncate text-14 font-bold">{title}</span>
          <button ref={close} type="button" onClick={onClose} aria-label={t('trailer.close')} className="ml-auto grid h-8 w-8 place-items-center rounded-[10px] bg-white/10">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <iframe
          title={t('trailer.of', { title })}
          src={`https://www.youtube-nocookie.com/embed/${youtubeKey}?autoplay=1&rel=0&modestbranding=1`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="aspect-video w-full border-0"
        />
      </div>
    </div>,
    document.body
  )
}
