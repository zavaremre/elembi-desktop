// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { PersonCard } from './PersonCard'

const mount = (profile: string | null): HTMLElement => {
  render(
    <LanguageProvider lang="tr">
      <PersonCard id={7} name="Ayşe Yılmaz" note="Kaptan" profile={profile} onOpen={() => {}} />
    </LanguageProvider>
  )
  return screen.getByRole('button', { name: /Ayşe Yılmaz/ })
}

/* The figure is decoration: the card's own name says who it is, so it is looked for as an element. */
describe('PersonCard', () => {
  afterEach(cleanup)

  it('draws a figure for someone without a photo', () => {
    const card = mount(null)
    expect(card.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    expect(card.querySelector('img')).toBeNull()
    expect(card.textContent).toContain('Ayşe Yılmaz')
  })

  it('shows the photo when there is one, and the figure if it will not load', () => {
    const card = mount('/face.jpg')
    const photo = screen.getByAltText('Ayşe Yılmaz')
    expect(card.querySelector('svg')).toBeNull()
    fireEvent.error(photo)
    expect(card.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    expect(card.querySelector('img')).toBeNull()
  })
})
