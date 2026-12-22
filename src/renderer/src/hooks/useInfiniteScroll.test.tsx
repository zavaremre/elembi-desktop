// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useInfiniteScroll } from './useInfiniteScroll'

const PAGE = 10
/** How many cards it takes to push the end of the list out of view. */
let fits = 0

/** Reports as the browser does: once when it starts looking, and after that only when the answer changes. */
class BrowserObserver {
  constructor(private readonly report: IntersectionObserverCallback) {}
  observe(target: Element): void {
    const isIntersecting = Number(screen.getByRole('status').textContent) < fits
    queueMicrotask(() => this.report([{ isIntersecting, target } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver))
  }
  disconnect(): void {}
}

function List({ total }: { total: number }): React.JSX.Element {
  const [shown, setShown] = useState(PAGE)
  const sentinelRef = useInfiniteScroll({ onMore: () => setShown((count) => count + PAGE), enabled: shown < total, drawn: shown })
  return (
    <>
      <output>{Math.min(shown, total)}</output>
      {shown < total ? <div ref={sentinelRef} /> : null}
    </>
  )
}

const drawn = (): number => Number(screen.getByRole('status').textContent)

describe('useInfiniteScroll', () => {
  beforeEach(() => vi.stubGlobal('IntersectionObserver', BrowserObserver))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('goes on adding pages while the end of the list is still in view', async () => {
    fits = 35
    await act(async () => void render(<List total={100} />))
    expect(drawn()).toBe(40)
  })

  it('adds nothing when the end is out of view, and stops at the last one', async () => {
    fits = 5
    await act(async () => void render(<List total={100} />))
    expect(drawn()).toBe(PAGE)
    cleanup()
    fits = 1000
    await act(async () => void render(<List total={25} />))
    expect(drawn()).toBe(25)
  })
})
