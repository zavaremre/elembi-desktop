import { useState } from 'react'

export interface ForgetEverything {
  /** `failed`: something is still on the disk, so the page stays and says so. */
  state: 'idle' | 'busy' | 'failed'
  forget: () => void
}

/**
 * "Bağlantıyı kaldır ve verileri sil". The player is closed first: a stream still open would hold the line, and its
 * place would be saved after the history is gone. [onForgotten] runs once everything went.
 */
export function useForgetEverything(closePlayer: () => void, onForgotten: () => void): ForgetEverything {
  const [state, setState] = useState<ForgetEverything['state']>('idle')

  const forget = (): void => {
    setState('busy')
    closePlayer()
    window.elembi.app
      .forgetEverything()
      .then((isGone) => {
        if (isGone) onForgotten()
        else setState('failed')
      })
      .catch((error: unknown) => {
        console.warn('[settings] could not delete the data:', error)
        setState('failed')
      })
  }

  return { state, forget }
}
