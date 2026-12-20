import { describe, expect, it } from 'vitest'
import {
  catalogueState,
  mayReloadOnReconnect,
  problemCause,
  problemMode,
  problemView,
  RECONNECT_RELOAD_EVERY_MS,
  rowsProblem,
  type ProblemInput
} from './pageProblem'

const NOW = 1_800_000_000_000
const base: ProblemInput = { line: { state: 'ok' }, online: true, catalogueError: null, now: NOW }

describe('problemCause: one cause, the most pressing', () => {
  it('says nothing while the line is fine and nothing failed', () => {
    expect(problemCause(base)).toBeNull()
  })

  it('puts no internet before anything the line says, since everything else follows from it', () => {
    expect(problemCause({ ...base, online: false, line: { state: 'unreachable', until: NOW + 60_000, hint: 'credentials' } })).toEqual({ kind: 'offline', reloads: false })
    expect(problemCause({ ...base, online: false, catalogueError: 'x' })).toEqual({ kind: 'offline', reloads: true })
    expect(problemCause({ ...base, online: false, reloadedAt: NOW - 60_000 })).toEqual({ kind: 'offline', reloads: false })
  })

  it('names cut logins whatever pause came with them, and keeps them past the pause', () => {
    expect(problemCause({ ...base, line: { state: 'unreachable', until: NOW + 90_000, hint: 'credentials' } })).toEqual({ kind: 'credentials', waitMs: 90_000 })
    expect(problemCause({ ...base, line: { state: 'blocked', until: NOW + 600_000, hint: 'credentials' } })).toEqual({ kind: 'credentials', waitMs: 600_000 })
    expect(problemCause({ ...base, line: { state: 'ok', hint: 'credentials' }, catalogueError: 'held' })).toEqual({ kind: 'credentials', waitMs: 0 })
    expect(problemCause({ ...base, line: { state: 'unreachable', until: NOW - 1, hint: 'credentials' } })).toEqual({ kind: 'credentials', waitMs: 0 })
  })

  it('reads a refused password, a block and an outage from the line, the lists’ own failure after them', () => {
    expect(problemCause({ ...base, line: { state: 'badCredentials' }, catalogueError: 'x' })).toEqual({ kind: 'badCredentials' })
    expect(problemCause({ ...base, line: { state: 'blocked', until: NOW + 30_000 }, catalogueError: 'x' })).toEqual({ kind: 'blocked', waitMs: 30_000 })
    expect(problemCause({ ...base, line: { state: 'unreachable', until: NOW + 30_000 }, catalogueError: 'x' })).toEqual({ kind: 'unreachable', waitMs: 30_000 })
    expect(problemCause({ ...base, catalogueError: 'Sağlayıcıya bağlantı reddedildi' })).toEqual({ kind: 'failed', message: 'Sağlayıcıya bağlantı reddedildi' })
  })

  it('turns a pause that ran out into a retry, never a stale countdown', () => {
    expect(problemCause({ ...base, line: { state: 'blocked', until: NOW }, catalogueError: 'held' })).toEqual({ kind: 'waitOver' })
    expect(problemCause({ ...base, line: { state: 'unreachable', until: NOW - 5_000 } })).toEqual({ kind: 'waitOver' })
  })

  it('takes TMDB last: the panel’s trouble is what empties a page first', () => {
    expect(problemCause({ ...base, tmdbError: 'tmdb' })).toEqual({ kind: 'tmdb', message: 'tmdb' })
    expect(problemCause({ ...base, tmdbError: 'tmdb', catalogueError: 'panel' })).toEqual({ kind: 'failed', message: 'panel' })
    expect(problemCause({ ...base, tmdbError: 'tmdb', line: { state: 'ok', hint: 'credentials' } })?.kind).toBe('credentials')
  })
})

describe('mayReloadOnReconnect: the reload by itself on a reconnect is rare and never against a held line', () => {
  const ok = { state: 'ok' } as const

  it('reloads the first time, then not again for ten minutes however often the network flaps', () => {
    expect(mayReloadOnReconnect({ line: ok, now: NOW })).toBe(true)
    expect(mayReloadOnReconnect({ line: ok, now: NOW + 5_000, reloadedAt: NOW })).toBe(false)
    expect(mayReloadOnReconnect({ line: ok, now: NOW + RECONNECT_RELOAD_EVERY_MS - 1, reloadedAt: NOW })).toBe(false)
    expect(mayReloadOnReconnect({ line: ok, now: NOW + RECONNECT_RELOAD_EVERY_MS, reloadedAt: NOW })).toBe(true)
  })

  it('never reloads during a pause, a block, after cut logins or a refused password', () => {
    expect(mayReloadOnReconnect({ line: { state: 'unreachable', until: NOW + 1 }, now: NOW })).toBe(false)
    expect(mayReloadOnReconnect({ line: { state: 'blocked', until: NOW + 600_000 }, now: NOW })).toBe(false)
    expect(mayReloadOnReconnect({ line: { state: 'ok', hint: 'credentials' }, now: NOW })).toBe(false)
    expect(mayReloadOnReconnect({ line: { state: 'unreachable', until: NOW - 1, hint: 'credentials' }, now: NOW })).toBe(false)
    expect(mayReloadOnReconnect({ line: { state: 'badCredentials' }, now: NOW })).toBe(false)
  })

  it('may reload once a pause has run out', () => {
    expect(mayReloadOnReconnect({ line: { state: 'unreachable', until: NOW }, now: NOW })).toBe(true)
    expect(mayReloadOnReconnect({ line: { state: 'blocked', until: NOW - 1 }, now: NOW })).toBe(true)
  })
})

describe('catalogueState and problemMode: the page goes only when it has nothing to show', () => {
  const failed = { data: null, error: 'held', loading: false }
  const full = { data: [1, 2], error: null, loading: false }
  const loading = { data: null, error: null, loading: true }

  it('takes the page’s lists together', () => {
    expect(catalogueState([failed, failed, failed])).toEqual({ loading: false, error: 'held', empty: true })
    expect(catalogueState([failed, full])).toEqual({ loading: false, error: 'held', empty: false })
    expect(catalogueState([failed, loading])).toEqual({ loading: true, error: 'held', empty: true })
  })

  it('stands in for an empty page, leaves one with content, and waits while an empty page still loads', () => {
    const cause = { kind: 'credentials' as const, waitMs: 0 }
    expect(problemMode(cause, catalogueState([failed, failed]))).toBe('page')
    expect(problemMode(cause, catalogueState([full]))).toBe('notice')
    expect(problemMode(cause, catalogueState([failed, loading]))).toBe('pending')
    expect(problemMode(null, catalogueState([failed]))).toBeNull()
  })

  it('keeps the notice on a page that does not stand on the catalogue', () => {
    expect(problemMode({ kind: 'badCredentials' }, null)).toBe('notice')
  })
})

describe('problemView: the words and buttons for each cause', () => {
  it('offers both ways out after cut logins, the retry waiting out the pause', () => {
    expect(problemView({ kind: 'credentials', waitMs: 99_000 })).toEqual({
      icon: 'lock',
      title: 'line.hint.title',
      body: { key: 'line.hint.body' },
      waitMs: 99_000,
      actions: [
        { id: 'update', disabled: false },
        { id: 'retryLine', disabled: true }
      ]
    })
    expect(problemView({ kind: 'credentials', waitMs: 0 }).actions[1]).toEqual({ id: 'retryLine', disabled: false })
  })

  it('asks only for the details after a refusal', () => {
    const view = problemView({ kind: 'badCredentials' })
    expect([view.title, view.actions]).toEqual(['line.badCredentials', [{ id: 'update', disabled: false }]])
  })

  it('has no button during a block, only the time left', () => {
    const view = problemView({ kind: 'blocked', waitMs: 300_000 })
    expect([view.title, view.body, view.waitMs, view.actions]).toEqual(['problem.blocked.title', { key: 'line.blockedBody' }, 300_000, []])
  })

  it('offers "Tekrar dene" for an outage, held until the pause ends, and after any pause that ran out', () => {
    expect(problemView({ kind: 'unreachable', waitMs: 60_000 })).toMatchObject({
      icon: 'offline',
      title: 'problem.unreachable.title',
      waitMs: 60_000,
      actions: [{ id: 'refresh', disabled: true }]
    })
    expect(problemView({ kind: 'waitOver' })).toMatchObject({ title: 'toast.failed', body: { key: 'problem.waitOver' }, actions: [{ id: 'refresh', disabled: false }] })
  })

  it('says a failed list in the main process’s words, with no code, and offers a retry', () => {
    expect(problemView({ kind: 'failed', message: 'Sağlayıcıya bağlantı reddedildi' })).toMatchObject({
      title: 'toast.failed',
      body: { text: 'Sağlayıcıya bağlantı reddedildi' },
      actions: [{ id: 'refresh', disabled: false }]
    })
  })

  it('has nothing to press offline or for TMDB, which both come back by themselves', () => {
    expect(problemView({ kind: 'offline', reloads: true })).toMatchObject({ icon: 'offline', title: 'problem.offline.title', body: { key: 'problem.offline.body' }, actions: [] })
    /* No promise it cannot keep: when it will not load by itself, it says "Tekrar dene" waits for the connection. */
    expect(problemView({ kind: 'offline', reloads: false }).body).toEqual({ key: 'problem.offline.bodyRetry' })
    expect(problemView({ kind: 'tmdb', message: 'Afiş ve özetler şu an getirilemiyor' })).toMatchObject({
      icon: 'alert',
      title: 'problem.tmdb.title',
      body: { text: 'Afiş ve özetler şu an getirilemiyor' },
      actions: []
    })
  })
})

describe('rowsProblem: rows gone for one reason say it once', () => {
  const rows = [
    { key: 'movies', title: 'Popüler Filmler', error: 'Afiş ve özetler şu an getirilemiyor' },
    { key: 'series', title: 'Popüler Diziler', error: 'Afiş ve özetler şu an getirilemiyor' }
  ]
  const settled = { explained: false, otherContent: true, settled: true }

  it('hides both failed rows and leaves one calm line where the first was, naming both', () => {
    const result = rowsProblem(rows, settled)
    expect([...result.hidden]).toEqual(['movies', 'series'])
    expect(result.calm).toEqual({ at: 'movies', titles: ['Popüler Filmler', 'Popüler Diziler'], message: 'Afiş ve özetler şu an getirilemiyor' })
    expect(result.page).toBeNull()
  })

  it('names only the row that failed', () => {
    const result = rowsProblem([{ ...rows[0], error: null }, rows[1]], settled)
    expect([...result.hidden]).toEqual(['series'])
    expect(result.calm?.at).toBe('series')
    expect(result.calm?.titles).toEqual(['Popüler Diziler'])
  })

  it('becomes the page’s one big notice when nothing else is on it', () => {
    const result = rowsProblem(rows, { ...settled, otherContent: false })
    expect(result.page).toBe('Afiş ve özetler şu an getirilemiyor')
    expect(result.calm).toBeNull()
  })

  it('only steps aside when a notice already names the cause (no internet)', () => {
    const result = rowsProblem(rows, { ...settled, explained: true, otherContent: false })
    expect(result.hidden.size).toBe(2)
    expect([result.calm, result.page]).toEqual([null, null])
  })

  it('keeps failed rows as placeholders until the page’s other lists answer', () => {
    const result = rowsProblem(rows, { ...settled, settled: false })
    expect([...result.waiting]).toEqual(['movies', 'series'])
    expect(result.hidden.size).toBe(0)
    expect([result.calm, result.page]).toEqual([null, null])
  })

  it('says nothing when nothing failed', () => {
    const result = rowsProblem(rows.map((row) => ({ ...row, error: null })), settled)
    expect([result.hidden.size, result.waiting.size, result.calm, result.page]).toEqual([0, 0, null, null])
  })
})
