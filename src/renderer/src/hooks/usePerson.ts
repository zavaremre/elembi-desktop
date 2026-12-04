import { useState } from 'react'
import { useAsync, type AsyncState } from './useAsync'
import type { PersonDetail } from '@shared/types'

export interface PersonState extends AsyncState<PersonDetail> {
  retry: () => void
}

/** Someone's page from TMDB: particulars, portraits and credits in one request. */
export function usePerson(id: number): PersonState {
  /* Bumped by retry, so the same id is asked for again. */
  const [attempt, setAttempt] = useState(0)
  const state = useAsync(() => window.elembi.tmdb.person(id), [id, attempt])
  return { ...state, retry: () => setAttempt((n) => n + 1) }
}
