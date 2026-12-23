import { describe, expect, it } from 'vitest'
import type { Genre } from '@shared/types'
import { chosenGenre } from './chosenGenre'

const GENRES: Genre[] = [
  { id: 35, name: 'Komedi', kind: 'movie' },
  { id: 18, name: 'Dram', kind: 'movie' },
  { id: 35, name: 'Komedi dizileri', kind: 'tv' }
]

describe('chosenGenre', () => {
  it('names the one genre of the kind', () => {
    expect(chosenGenre({ kind: 'movie', genreIds: [35], query: '' }, GENRES)?.name).toBe('Komedi')
    expect(chosenGenre({ kind: 'tv', genreIds: [35], query: ' ' }, GENRES)?.name).toBe('Komedi dizileri')
  })

  it('names none with several genres, a search or an unknown genre', () => {
    expect(chosenGenre({ kind: 'movie', genreIds: [35, 18], query: '' }, GENRES)).toBeNull()
    expect(chosenGenre({ kind: 'movie', genreIds: [], query: '' }, GENRES)).toBeNull()
    expect(chosenGenre({ kind: 'movie', genreIds: [35], query: 'room' }, GENRES)).toBeNull()
    expect(chosenGenre({ kind: 'movie', genreIds: [99], query: '' }, GENRES)).toBeNull()
  })
})
