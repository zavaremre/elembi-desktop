import { describe, expect, it } from 'vitest'
import { isCancelledError } from './cancelled'

describe('isCancelledError', () => {
  it('knows a request called off on purpose', () => {
    expect(isCancelledError(new Error('fetch failed: Fetch request has been canceled'))).toBe(true)
    expect(isCancelledError(new Error("Error invoking remote method 'tmdb:person': Error: Fetch request has been cancelled"))).toBe(true)
    expect(isCancelledError(new DOMException('The operation was aborted.', 'AbortError'))).toBe(true)
    expect(isCancelledError({ name: 'AbortError', message: 'signal is aborted without reason' })).toBe(true)
    expect(isCancelledError(new Error('The play() request was interrupted by a new load request.'))).toBe(true)
    expect(isCancelledError('net::ERR_ABORTED')).toBe(true)
  })

  it('leaves real failures alone', () => {
    expect(isCancelledError(new Error('TMDB yanıt vermiyor (HTTP 503)'))).toBe(false)
    expect(isCancelledError(new Error('fetch failed'))).toBe(false)
    expect(isCancelledError(new Error('Yayın açılamadı (HTTP 602)'))).toBe(false)
    expect(isCancelledError(null)).toBe(false)
    expect(isCancelledError(undefined)).toBe(false)
  })
})
