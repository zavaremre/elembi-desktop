import { useLayoutEffect, useState } from 'react'
import type { CSSProperties, RefObject } from 'react'

/** The Live TV page's preview frame, while that page is on screen. */
export interface PreviewDock {
  element: HTMLElement
  /** The channel the frame stands for, so leaving full screen comes back to it only for that channel. */
  channelId: number
}

interface Box {
  left: number
  top: number
  width: number
  height: number
}

const HIDDEN: CSSProperties = { visibility: 'hidden' }

/**
 * Where the player stands while it plays in the Live TV page: exactly over the page's preview frame. The one video
 * element cannot be moved into the page without the browser stopping it, so the frame is measured instead, again
 * whenever the frame, the window or the page's scroll changes.
 */
export function usePreviewDock(isActive: boolean, dock: RefObject<PreviewDock | null>): CSSProperties {
  const [box, setBox] = useState<Box | null>(null)

  useLayoutEffect(() => {
    const frame = dock.current?.element
    if (!isActive || !frame) return
    const measure = (): void => {
      const { left, top, width, height } = frame.getBoundingClientRect()
      setBox((current) =>
        current && current.left === left && current.top === top && current.width === width && current.height === height
          ? current
          : { left, top, width, height }
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(frame)
    window.addEventListener('resize', measure)
    document.addEventListener('scroll', measure, { capture: true, passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
      document.removeEventListener('scroll', measure, { capture: true })
    }
  }, [isActive, dock])

  return box ? { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` } : HIDDEN
}
