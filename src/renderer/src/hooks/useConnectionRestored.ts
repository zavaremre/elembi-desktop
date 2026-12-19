import { useEffect, useRef } from 'react'
import { nextConnection, type ConnectionPhase, type ConnectionSnapshot } from '@/lib/connectionRestore'

/**
 * Calls `onRestored` once each time the provider connection comes back after failing or being held (see
 * connectionRestore.ts). Lives in the app shell, which never unmounts, so moving between pages is no change.
 */
export function useConnectionRestored({ bad, good }: ConnectionSnapshot, onRestored: () => void): void {
  const phase = useRef<ConnectionPhase>('unknown')

  useEffect(() => {
    const next = nextConnection(phase.current, { bad, good })
    phase.current = next.phase
    if (next.restored) onRestored()
    /* Only a change of state counts; a new callback on each render is not one. */
  }, [bad, good])
}
