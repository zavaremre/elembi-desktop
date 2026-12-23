import { useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'
import liveStill from '@/assets/heroes/live-hero.webp'
import { useT } from '@/i18n'
import type { PreviewDock } from '@/hooks/usePreviewDock'
import { PreviewProblem } from './PreviewProblem'
import { PreviewSpinner } from './PreviewSpinner'

interface PreviewFrameProps {
  channelId: number
  channelName: string
  /** Where the player finds this frame to stand over. */
  dock: RefObject<PreviewDock | null>
  /** The channel plays here: the player covers the frame. */
  isPlaying: boolean
  /** The channel is on its way into the frame. */
  isWaiting: boolean
  /** Other devices hold every connection of the line, so the channel waits. */
  held: { others: number; max: number } | null
  onStart: () => void
  onRetry: () => void
}

/**
 * The page's screen. It opens nothing by itself: until a channel is picked it shows a still with a play control, and
 * the one player stands over it while the channel plays there.
 */
export function PreviewFrame({ channelId, channelName, dock, isPlaying, isWaiting, held, onStart, onRetry }: PreviewFrameProps): React.JSX.Element {
  const t = useT()
  const frameRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!frameRef.current) return
    dock.current = { element: frameRef.current, channelId }
    return () => {
      dock.current = null
    }
  }, [dock, channelId])

  return (
    <div ref={frameRef} className="preview-frame relative aspect-video w-full flex-none bg-ink2">
      <img src={liveStill} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover object-[52%_50%] opacity-60" />
      {isPlaying ? null : held ? (
        <PreviewProblem
          title={t('lineFull.title')}
          message={t('lineFull.body', { active: held.others, max: held.max })}
          action={{ label: t('common.retry'), onClick: onRetry }}
        />
      ) : isWaiting ? (
        <PreviewSpinner />
      ) : (
        <button type="button" onClick={onStart} aria-label={t('live.startPreview', { name: channelName })} className="preview-start">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5.5v13l11-6.5z" />
          </svg>
        </button>
      )}
    </div>
  )
}
