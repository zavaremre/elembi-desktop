import { useEffect, useState } from 'react'
import type { Channel } from '@shared/types'
import type { Playback } from './usePlayback'
import { useSettled } from './useSettled'

/**
 * How long a picked channel waits before its stream opens. Going through the channels then opens only the one the
 * viewer stops at, and the panel has the time to count the stream closed before it as closed.
 */
export const PREVIEW_SETTLE_MS = 500

type PreviewPlayback = Pick<Playback, 'target' | 'mode' | 'previewChannel' | 'closePreview' | 'close'>

export interface LivePreview {
  /** The channel on its way into the frame: settling, or waiting for the account's answer. */
  waitingId: number | null
  /** Whether a channel is the one that plays, in the frame or in the small window. */
  isPlaying: (channelId: number) => boolean
  /** Starts a channel in the frame, or takes its stream there from the small window. */
  pick: (channel: Channel) => void
  /** Plays a channel in full. The stream in the frame goes on; none is opened a second time. */
  watch: (channel: Channel) => void
}

/**
 * What the Live TV page does with its preview frame. The line carries one stream, so the one that plays is closed the
 * moment another channel is picked, and leaving the page ends the preview with it.
 */
export function useLivePreview(playback: PreviewPlayback, onWatch: (channel: Channel) => void): LivePreview {
  const { target, mode, previewChannel, closePreview, close } = playback
  const { settle, cancel } = useSettled(PREVIEW_SETTLE_MS)
  const [waitingId, setWaitingId] = useState<number | null>(null)

  useEffect(() => closePreview, [closePreview])

  const isPlaying = (channelId: number): boolean => target?.kind === 'live' && target.id === channelId

  const pick = (channel: Channel): void => {
    if (isPlaying(channel.id)) {
      cancel()
      setWaitingId(null)
      if (mode !== 'preview') void previewChannel(channel)
      return
    }
    if (target && mode !== 'preview') close()
    closePreview()
    setWaitingId(channel.id)
    settle(() => {
      void previewChannel(channel).finally(() => setWaitingId((current) => (current === channel.id ? null : current)))
    })
  }

  const watch = (channel: Channel): void => {
    const open = (): void => {
      setWaitingId(null)
      onWatch(channel)
    }
    if (waitingId === null || isPlaying(channel.id)) {
      cancel()
      open()
      return
    }
    /* Still settling: a double click picks the row first, and the stream before it has only just been closed. */
    setWaitingId(channel.id)
    settle(open)
  }

  return { waitingId, isPlaying, pick, watch }
}
