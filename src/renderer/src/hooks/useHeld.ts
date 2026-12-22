import { useState } from 'react'

/** The value as it is, or while `isHeld` the one it had when the hold began. */
export function useHeld<T>(value: T, isHeld: boolean): T {
  const [held, setHeld] = useState(value)
  if (!isHeld && held !== value) setHeld(value)
  return isHeld ? held : value
}
