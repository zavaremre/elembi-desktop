/*
 * A request called off on purpose (the viewer moved on, a newer request replaced it, the window lost focus) is not
 * a failure: "fetch failed: Fetch request has been canceled" or an AbortError on screen read as a broken page
 * (decision 2026-12-19). Such an error is retried quietly or dropped, never shown.
 */

const CANCELLED_TEXT =
  /fetch request has been cancel+ed|request (?:was|has been) cancel+ed|operation was aborted|aborted by the user|the user aborted|\bAbortError\b|play\(\) request was interrupted|ERR_ABORTED/i

/** True for an error that says a request was called off rather than failed. */
export function isCancelledError(error: unknown): boolean {
  if (error === null || error === undefined) return false
  if (typeof error === 'object' && 'name' in error && (error as { name?: unknown }).name === 'AbortError') return true
  const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  return CANCELLED_TEXT.test(text)
}
