import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '@/i18n'
import { Chip } from '../Chip'
import { ShareButton } from '../ShareButton'
import { GalleryArrow } from './GalleryArrow'
import { GalleryPicture } from './GalleryPicture'
import { GalleryStrip } from './GalleryStrip'
import { useGalleryViewer } from '@/hooks/useGalleryViewer'
import { useModalFocus } from '@/hooks/useModalFocus'
import { pictureName } from '@/lib/gallery'
import { pictureLink } from '@/lib/img'
import { shareText } from '@/lib/shareText'
import type { TitlePicture } from '@shared/types'

interface GalleryViewerProps {
  title: string
  year: string | null
  gallery: readonly TitlePicture[]
  /** The picture it opens at. */
  start: number
  onClose: () => void
}

const KINDS = [
  { kind: 'scene', label: 'gallery.scenes' },
  { kind: 'poster', label: 'gallery.posters' }
] as const

/**
 * A title's pictures over the whole window, one at a time with the rest in a strip under it. They can be shared as a
 * link, not saved: TMDB lets the app show them and says nothing that would let it hand out the files.
 */
export function GalleryViewer({ title, year, gallery, start, onClose }: GalleryViewerProps): React.JSX.Element {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const { at, show, step } = useGalleryViewer(gallery, start)
  useModalFocus(dialog, close, onClose)

  const picture = gallery[at]
  const name = pictureName(gallery, picture, t)
  const kinds = KINDS.map((entry) => ({ ...entry, first: gallery.findIndex(({ kind }) => kind === entry.kind) })).filter(({ first }) => first >= 0)
  const isSeveral = gallery.length > 1

  return createPortal(
    <div ref={dialog} role="dialog" aria-modal="true" aria-label={t('gallery.of', { title })} className="gallery-viewer win-clip">
      <div className="gallery-bar drag">
        <div className="min-w-0">
          <p className="truncate text-16 font-semibold">{title}</p>
          <p aria-live="polite" className="text-14 font-medium text-tx2 tabular-nums">
            <span className="sr-only">{name}, </span>
            {at + 1} / {gallery.length}
          </p>
        </div>
        <div className="nodrag flex items-center gap-[calc(var(--u)*10)]">
          {kinds.length > 1
            ? kinds.map(({ kind, label, first }) => (
                <Chip key={kind} label={t(label)} spoken={t(label)} pressed={picture.kind === kind} onPress={() => show(first)} />
              ))
            : null}
        </div>
        <div className="nodrag flex items-center justify-end gap-[calc(var(--u)*13.33)]">
          <ShareButton text={shareText(title, year, pictureLink(picture.path))} className="btn-icon" />
          <button ref={close} type="button" onClick={onClose} aria-label={t('win.close')} title={t('win.close')} className="btn-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
      </div>

      {/* A press beside the picture closes it, as beside every dialog. */}
      <div className="gallery-stage" onClick={(event) => event.target === event.currentTarget && onClose()}>
        <GalleryPicture key={picture.path} picture={picture} name={name} />
        {isSeveral ? (
          <>
            <GalleryArrow side="start" onPress={() => step(-1)} />
            <GalleryArrow side="end" onPress={() => step(1)} />
          </>
        ) : null}
      </div>

      {isSeveral ? <GalleryStrip gallery={gallery} at={at} onShow={show} /> : null}
    </div>,
    document.body
  )
}
