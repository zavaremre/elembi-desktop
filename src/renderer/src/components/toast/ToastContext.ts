import { createContext, useContext } from 'react'
import type { NoticeAction, NoticeIcon } from '../NoticeCard'

export interface ToastOptions {
  /** An icon other than the tick (no network, a lock, the TV, a fault). */
  icon?: NoticeIcon
  /** A small line above the message naming what it is about: the title, the match. */
  caption?: string
  /** A second line under the message: what happened in full, or what to do. */
  detail?: string
  /** That title's poster, shown in place of the icon. */
  picture?: string | null
  action?: NoticeAction
}

/** Shows a short message at the top of the window for a moment; a new one replaces any still showing. */
export type ShowToast = (message: string, options?: ToastOptions) => void

export interface ShownToast extends ToastOptions {
  id: number
  message: string
}

export const ToastContext = createContext<ShowToast>(() => undefined)

/** The toast on screen and how to send it away, for the outlet that draws it. */
export const ToastStateContext = createContext<{ toast: ShownToast | null; dismiss: () => void }>({
  toast: null,
  dismiss: () => undefined
})

export function useToast(): ShowToast {
  return useContext(ToastContext)
}
