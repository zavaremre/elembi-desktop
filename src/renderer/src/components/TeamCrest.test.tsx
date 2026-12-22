// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { TeamCrest } from './TeamCrest'
import { TeamPlate } from './sports/TeamPlate'

afterEach(cleanup)

const CREST = 'https://crests.example/one.png'
const picture = (root: HTMLElement): HTMLImageElement => {
  const image = root.querySelector('img')
  if (!image) throw new Error('no picture')
  return image
}

describe('a side’s crest', () => {
  it('is its letters when the feed sends none, two in a line and three on their own', () => {
    expect(render(<TeamCrest name="Galatasaray" badge={null} letters={2} className="size-5" />).container.textContent).toBe('GA')
    expect(render(<TeamCrest name="Galatasaray" badge={null} letters={3} className="size-20" />).container.textContent).toBe('GAL')
    expect(render(<TeamPlate name="Real Madrid" crest={null} />).container.textContent).toBe('RM')
  })

  it('is its letters when the picture does not load, and the next picture gets its try', () => {
    const { container, rerender } = render(<TeamCrest name="Real Madrid" badge={CREST} letters={2} className="size-5" />)
    fireEvent.error(picture(container))
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toBe('RM')
    rerender(<TeamCrest name="Real Madrid" badge={`${CREST}?2`} letters={2} className="size-5" />)
    expect(picture(container).src).toBe(`${CREST}?2`)

    const plate = render(<TeamPlate name="Miami" crest={CREST} />).container
    fireEvent.error(picture(plate))
    expect(plate.querySelector('img')).toBeNull()
    expect(plate.textContent).toBe('MIA')
  })

  it('is a shield, never an empty round, for a name without a letter', () => {
    const { container } = render(<TeamPlate name="???" crest={null} />)
    expect(container.textContent).toBe('')
    expect(container.querySelector('svg')).toBeTruthy()
  })
})
