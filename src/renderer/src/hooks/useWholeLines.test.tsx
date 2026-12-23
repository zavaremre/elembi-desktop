// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useWholeLines } from './useWholeLines'

const LINE_HEIGHT = 30

function Sample({ words }: { words: string }): React.JSX.Element {
  const { ref, lines, needed, isCut } = useWholeLines(words)
  return (
    <>
      <div ref={ref} style={{ lineHeight: `${LINE_HEIGHT}px` }}>
        <p>{words}</p>
      </div>
      <output>{JSON.stringify({ lines, needed, isCut })}</output>
    </>
  )
}

/** jsdom lays nothing out: the box is given its height, and the words theirs. */
function drawn(boxHeight: number, wordsHeight: number): unknown {
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(boxHeight)
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(wordsHeight)
  render(<Sample words="Konu" />)
  return JSON.parse(screen.getByRole('status').textContent ?? '')
}

describe('useWholeLines', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        disconnect(): void {}
      }
    )
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('shows only the lines the box holds whole', () => {
    expect(drawn(175, 240)).toEqual({ lines: 5, needed: 8, isCut: true })
  })

  it('cuts nothing off words that fit, a rounded pixel aside', () => {
    expect(drawn(89.5, 91)).toEqual({ lines: 3, needed: 3, isCut: false })
  })
})
