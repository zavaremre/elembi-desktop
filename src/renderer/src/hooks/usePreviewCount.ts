import { useEffect } from 'react'

/** How long a channel plays in the preview before it counts as watched. */
export const PREVIEW_COUNTS_AFTER_MS = 30_000

/** Tells once a preview's picture has been on for half a minute; one that fails or is left sooner says nothing. */
export function usePreviewCount(channelId: number | null, onCount: (channelId: number) => void): void {
  useEffect(() => {
    if (channelId === null) return
    const timer = window.setTimeout(() => onCount(channelId), PREVIEW_COUNTS_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [channelId, onCount])
}
