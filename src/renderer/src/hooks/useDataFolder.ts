import { useState } from 'react'

export interface DataFolder {
  /** The system could not show it: no file manager, mostly a bare Linux. */
  hasFailed: boolean
  open: () => void
}

/** Shows the folder the app keeps its data in, in the system's file manager. */
export function useDataFolder(): DataFolder {
  const [hasFailed, setHasFailed] = useState(false)

  const open = (): void => {
    setHasFailed(false)
    window.elembi.app
      .openDataDir()
      .then((error) => {
        if (error) console.warn('[settings] could not open the data folder:', error)
        setHasFailed(error !== '')
      })
      .catch((error: unknown) => {
        console.warn('[settings] could not open the data folder:', error)
        setHasFailed(true)
      })
  }

  return { hasFailed, open }
}
