// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { YearRangeSlider } from './YearRangeSlider'
import { ALL_YEARS } from '@/lib/yearRange'

function Host(): React.JSX.Element {
  const [years, setYears] = useState(ALL_YEARS)
  return (
    <LanguageProvider lang="tr">
      <YearRangeSlider bounds={{ from: 1950, to: 2026 }} value={years} onChange={setYears} />
    </LanguageProvider>
  )
}

const handle = (name: string): HTMLInputElement => screen.getByRole<HTMLInputElement>('slider', { name })
const move = (name: string, year: number): void => {
  fireEvent.change(handle(name), { target: { value: String(year) } })
}

describe('YearRangeSlider', () => {
  afterEach(cleanup)

  it('has two named sliders over the catalogue’s years and says when every year is in', () => {
    render(<Host />)
    expect(screen.getByRole('group', { name: /Yıl/ })).toBeTruthy()
    expect([handle('Başlangıç yılı').value, handle('Bitiş yılı').value]).toEqual(['1950', '2026'])
    expect(handle('Bitiş yılı').min).toBe('1950')
    expect(screen.getByText('Tüm yıllar')).toBeTruthy()
  })

  it('writes the chosen years out, and "all" again when both handles are back', () => {
    render(<Host />)
    move('Başlangıç yılı', 1994)
    move('Bitiş yılı', 2008)
    expect(screen.getByText('1994–2008')).toBeTruthy()
    move('Başlangıç yılı', 1950)
    move('Bitiş yılı', 2026)
    expect(screen.getByText('Tüm yıllar')).toBeTruthy()
  })

  it('stops a handle at the other one', () => {
    render(<Host />)
    move('Bitiş yılı', 2000)
    move('Başlangıç yılı', 2015)
    expect(handle('Başlangıç yılı').value).toBe('2000')
    expect(screen.getByText('2000')).toBeTruthy()
  })

  it('lays the handle that can still move on top where the two meet', () => {
    render(<Host />)
    move('Başlangıç yılı', 2026)
    expect(handle('Başlangıç yılı').className).toContain('z-1')
    expect(handle('Bitiş yılı').className).not.toContain('z-1')
  })
})
