// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { usePageUnderPlayer } from './usePageUnderPlayer'

afterEach(cleanup)

function Harness({ isFull }: { isFull: boolean }): React.JSX.Element {
  const page = usePageUnderPlayer(isFull)
  return (
    <>
      <div data-testid="page" {...page}>
        <button type="button">Watch</button>
      </div>
      {isFull && <button type="button">Pause</button>}
    </>
  )
}

describe('usePageUnderPlayer', () => {
  it('keeps the keyboard out of the page while the player covers it', () => {
    const { rerender } = render(<Harness isFull={false} />)
    expect(screen.getByTestId('page').hasAttribute('inert')).toBe(false)
    rerender(<Harness isFull />)
    expect(screen.getByTestId('page').hasAttribute('inert')).toBe(true)
  })

  it('goes on from the same place in the page when the player leaves', () => {
    const { rerender } = render(<Harness isFull={false} />)
    screen.getByText('Watch').focus()
    rerender(<Harness isFull />)
    screen.getByText('Pause').focus()
    rerender(<Harness isFull={false} />)
    expect(document.activeElement).toBe(screen.getByText('Watch'))
  })
})
