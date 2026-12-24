import { useCallback, useEffect, useState } from 'react'
import type { UpdateInfo } from '@shared/types'

/** `failed`: the release page did not answer, so nothing can be said about a newer version. */
type UpdateCheckState = 'idle' | 'busy' | 'done' | 'failed'

export interface UpdateCheck {
  state: UpdateCheckState
  /** A newer release and how far this copy is with it. */
  found: UpdateInfo | null
  check: () => void
  install: () => void
}

/**
 * Settings' own look for a newer version. The main process keeps an answer for a day, so opening the page asks GitHub
 * at most once in that time; the subscription's panel has no part in it.
 */
export function useUpdateCheck(isOn: boolean): UpdateCheck {
  const [state, setState] = useState<UpdateCheckState>('idle')
  const [found, setFound] = useState<UpdateInfo | null>(null)

  const check = useCallback((): void => {
    setState('busy')
    const ask = async (): Promise<void> => {
      const info = await window.elembi.app.update()
      /* "Nothing newer" and "could not look" come back alike; only the first may say "güncel". */
      const isAnswered = info !== null || (await window.elembi.app.updateChecked())
      setFound(info)
      setState(isAnswered ? 'done' : 'failed')
    }
    ask().catch((error: unknown) => {
      console.warn('[settings] could not check for a new version:', error)
      setState('failed')
    })
  }, [])

  useEffect(() => {
    if (!isOn) return
    /* Progress arrives from the main process while a download runs. */
    const stop = window.elembi.app.onUpdate((info) => {
      setFound(info)
      setState('done')
    })
    check()
    return stop
  }, [isOn, check])

  const install = useCallback((): void => {
    window.elembi.app.installUpdate().catch((error: unknown) => console.warn('[settings] could not install the new version:', error))
  }, [])

  return { state, found, check, install }
}
