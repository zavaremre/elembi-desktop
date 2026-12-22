import { useState } from 'react'
import { useToast } from '@/components/toast/ToastContext'
import type { Translate } from '@/i18n'

export interface WatchHistoryControls {
  /** Whether the app remembers what is watched. */
  isKept: boolean
  setKept: (kept: boolean) => void
  clear: () => void
}

/**
 * The viewer's say over the watch history: whether one is kept, and wiping it. The main process holds the rule
 * (store.ts); this keeps the answer the interface shows and has the rows read again after each change.
 */
export function useWatchHistory(savedAnswer: boolean, reload: () => void, t: Translate): WatchHistoryControls {
  /* What this session said, else what the settings kept, as the over-18 answer does. */
  const [answer, setAnswer] = useState<boolean | null>(null)
  const toast = useToast()

  const setKept = async (kept: boolean): Promise<void> => {
    setAnswer(kept)
    try {
      setAnswer(await window.elembi.app.setWatchHistory(kept))
      reload()
    } catch (error) {
      console.warn('[history] setting not kept:', error)
      setAnswer(!kept)
      toast(t('history.saveFailed'), { icon: 'alert' })
    }
  }

  const clear = async (): Promise<void> => {
    try {
      await window.elembi.store.clearHistory()
      reload()
      toast(t('history.cleared'))
    } catch (error) {
      console.warn('[history] not cleared:', error)
      toast(t('history.clearFailed'), { icon: 'alert' })
    }
  }

  return {
    isKept: answer ?? savedAnswer,
    setKept: (kept) => void setKept(kept),
    clear: () => void clear()
  }
}
