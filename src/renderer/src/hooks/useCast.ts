import { useCallback, useEffect, useRef, useState } from 'react'
import type { CastDevice, CastRequest, CastStatus } from '@shared/types'

const IDLE: CastStatus = { state: 'idle', device: null, position: 0, duration: 0, live: false, error: null }

export interface Cast {
  status: CastStatus
  /** A TV has the title, or just had it and says why it stopped: the player's own element stays closed. */
  active: boolean
  /** The TVs found by the last search; null while one runs. */
  devices: CastDevice[] | null
  /** The last search was refused by the OS: Local Network access is off for the app. */
  denied: boolean
  search: () => void
  start: (request: CastRequest) => void
  toggle: () => void
  seek: (seconds: number) => void
  /** Ends the cast; the idle status that follows keeps where the TV was, so the player can go on from there. */
  stop: () => Promise<void>
}

export function useCast(): Cast {
  const [status, setStatus] = useState<CastStatus>(IDLE)
  const [devices, setDevices] = useState<CastDevice[] | null>([])
  const [denied, setDenied] = useState(false)
  /*
   * Sent from an effect, not from the click: by the time effects run, the commit that suspended the
   * player's element has closed its connection, so the computer never holds two streams of the panel's.
   */
  const [pending, setPending] = useState<CastRequest | null>(null)
  const searchCall = useRef(0)
  const activeRef = useRef(false)
  activeRef.current = status.state !== 'idle'

  useEffect(() => window.elembi.cast.onStatus(setStatus), [])

  useEffect(() => {
    if (!pending) return
    window.elembi.cast
      .start(pending)
      .then(setStatus)
      .catch((error: unknown) => setStatus({ ...IDLE, state: 'error', error: error instanceof Error ? error.message : String(error) }))
    setPending(null)
  }, [pending])

  /* A TV left playing after the player is gone would hold the line with nobody to stop it. */
  useEffect(
    () => () => {
      if (activeRef.current) void window.elembi.cast.stop().catch(() => undefined)
    },
    []
  )

  const search = useCallback((): void => {
    const call = ++searchCall.current
    setDevices(null)
    window.elembi.cast
      .devices()
      .then((found) => {
        if (call !== searchCall.current) return
        setDevices(found.devices)
        setDenied(found.denied)
      })
      .catch(() => {
        if (call === searchCall.current) setDevices([])
      })
  }, [])

  const start = useCallback((request: CastRequest): void => {
    setStatus({ ...IDLE, state: 'connecting', position: request.start, live: request.live })
    setPending(request)
  }, [])

  const toggle = useCallback((): void => {
    void window.elembi.cast
      .control(status.state === 'playing' ? 'pause' : 'play')
      .then(setStatus)
      .catch(() => undefined)
  }, [status.state])

  const seek = useCallback((seconds: number): void => {
    setStatus((current) => ({ ...current, state: 'buffering', position: seconds }))
    void window.elembi.cast.seek(seconds).then(setStatus).catch(() => undefined)
  }, [])

  const stop = useCallback(async (): Promise<void> => {
    const final = await window.elembi.cast.stop().catch(() => null)
    setStatus((current) => ({ ...IDLE, position: final && final.position > 0 ? final.position : current.position }))
  }, [])

  return { status, active: status.state !== 'idle', devices, denied, search, start, toggle, seek, stop }
}
