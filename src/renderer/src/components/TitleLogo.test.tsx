// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TitleLogo } from './TitleLogo'

afterEach(cleanup)

const view = (path: string | null, title: string, onShape?: (path: string, ratio: number) => void): React.JSX.Element => (
  <TitleLogo path={path} title={title} className="" onShape={onShape}>
    <h1>{title}</h1>
  </TitleLogo>
)

/** jsdom loads no pictures, so a test says what size the file turned out to have. */
function load(image: HTMLElement, width: number, height: number): void {
  Object.defineProperties(image, { naturalWidth: { value: width }, naturalHeight: { value: height } })
  fireEvent.load(image)
}

describe('a title’s logo', () => {
  it('is its name when TMDB has no logo', () => {
    render(view(null, 'Silver Harbour'))
    expect(screen.getByRole('heading', { name: 'Silver Harbour' })).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('gives way to the name when it cannot be drawn, and the next title’s logo gets its own try', () => {
    const { rerender } = render(view('/harbour.svg', 'Silver Harbour'))
    expect(screen.queryByRole('heading')).toBeNull()
    fireEvent.error(screen.getByRole('img', { name: 'Silver Harbour' }))
    expect(screen.getByRole('heading', { name: 'Silver Harbour' })).toBeTruthy()

    rerender(view('/orchard.png', 'Winter Orchard'))
    expect(screen.getByRole('img', { name: 'Winter Orchard' })).toBeTruthy()
    expect(screen.queryByRole('heading')).toBeNull()
  })

  it('gives way to the name when the file loads without a size', () => {
    const onShape = vi.fn()
    render(view('/harbour.svg', 'Silver Harbour', onShape))
    load(screen.getByRole('img'), 0, 0)
    expect(screen.getByRole('heading', { name: 'Silver Harbour' })).toBeTruthy()
    expect(onShape).not.toHaveBeenCalled()
  })

  it('tells its shape once it is there', () => {
    const onShape = vi.fn()
    render(view('/harbour.png', 'Silver Harbour', onShape))
    load(screen.getByRole('img'), 1280, 320)
    expect(onShape).toHaveBeenCalledWith('/harbour.png', 4)
  })
})
