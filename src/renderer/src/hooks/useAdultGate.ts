import { createContext, useContext } from 'react'

/** The over-18 question (decision 2026-12-19), answered once and kept in the settings. */
export interface AdultGate {
  confirmed: boolean
  /**
   * Runs `onConfirmed` at once when the viewer has already said they are over 18, else asks first. "Hayır" (or
   * Esc) runs `onDeclined` when given and otherwise leaves the viewer where they were.
   */
  request: (onConfirmed: () => void, onDeclined?: () => void) => void
  /** "Onayı kaldır" in Settings. */
  revoke: () => void
}

export const AdultGateContext = createContext<AdultGate>({
  confirmed: false,
  request: () => undefined,
  revoke: () => undefined
})

export function useAdultGate(): AdultGate {
  return useContext(AdultGateContext)
}
