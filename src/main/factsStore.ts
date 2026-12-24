import { appendFile, readFile, rename, rm, writeFile } from 'node:fs/promises'

/** What TMDB said about one name of the catalogue. Everything but the posters is the same in every language. */
export interface FactsRow {
  /** Null when TMDB knows no such title: kept too, so it is not asked again on every start. */
  tmdbId: number | null
  /** TMDB's genre ids as it gives them, a series' own ones included. */
  genres: number[]
  year: number | null
  popularity: number
  /** By interface language ("tr", "en"), as TMDB draws a poster for each; null when it has none. */
  posters: Record<string, string | null>
  /** Dollars; 0 when TMDB has no figure. Absent until it was asked for. */
  budget?: number
  /** The language it was made in ("tr"); empty when TMDB does not say. Absent in a row kept by 0.15.2 or older. */
  originalLanguage?: string
  /** When it was asked. */
  at: number
}

export interface FactsStore {
  /** Reads the file, once; the rest answers from memory. Awaited before anything is put. */
  load: () => Promise<void>
  get: (key: string) => FactsRow | undefined
  put: (key: string, row: FactsRow) => void
  /** Called with the key of every row kept. */
  onPut: (listener: (key: string) => void) => void
  /** Settles once everything kept so far is on disk. */
  flush: () => Promise<void>
  /** Deletes every row and the file, for good: a lookup still under way that is put afterwards is not kept. */
  destroy: () => Promise<void>
}

/** Rows are written together this often: a crash loses a second of lookups, which are then asked again. */
const WRITE_DELAY_MS = 1000
/** The file is rewritten when it holds this many times more lines than rows. */
const WASTE = 2

const isNumberOrNull = (value: unknown): value is number | null => value === null || typeof value === 'number'

function readLine(line: string): [string, FactsRow] | null {
  let value: unknown
  try {
    value = JSON.parse(line)
  } catch {
    /* The last line of a file whose write was cut off by a crash. */
    return null
  }
  if (!value || typeof value !== 'object') return null
  const { key, ...row } = value as { key?: unknown } & Partial<Record<keyof FactsRow, unknown>>
  if (typeof key !== 'string' || !isNumberOrNull(row.tmdbId) || !isNumberOrNull(row.year)) return null
  if (!Array.isArray(row.genres) || typeof row.popularity !== 'number' || typeof row.at !== 'number') return null
  if (!row.posters || typeof row.posters !== 'object') return null
  return [key, row as FactsRow]
}

const toLine = (key: string, row: FactsRow): string => `${JSON.stringify({ key, ...row })}\n`

/**
 * The catalogue's TMDB facts on disk: one JSON line a row, a later line replacing an earlier one with its key. Tens of
 * thousands of rows arrive a few at a time while the filler works, and appending costs only what is new, where one JSON
 * file was rewritten whole at every step.
 */
export function createFactsStore(file: string): FactsStore {
  const rows = new Map<string, FactsRow>()
  const listeners: ((key: string) => void)[] = []
  let loading: Promise<void> | null = null
  let unwritten = ''
  let timer: ReturnType<typeof setTimeout> | null = null
  /* One write at a time, in order. */
  let writing: Promise<void> = Promise.resolve()
  const temporary = `${file}.tmp`
  let isDestroyed = false

  const write = (task: () => Promise<void>): Promise<void> => {
    writing = writing.then(task).catch((error: unknown) => {
      /* A full or read-only disk costs the next start its memory, never this one its rows. */
      console.warn('[facts] not written:', error instanceof Error ? error.message : error)
    })
    return writing
  }

  const flush = (): Promise<void> => {
    if (timer) clearTimeout(timer)
    timer = null
    const lines = unwritten
    unwritten = ''
    return lines ? write(() => appendFile(file, lines)) : writing
  }

  const rewrite = (): Promise<void> =>
    write(async () => {
      await writeFile(temporary, [...rows].map(([key, row]) => toLine(key, row)).join(''))
      await rename(temporary, file)
    })

  const read = async (): Promise<void> => {
    const text = await readFile(file, 'utf8').catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') console.warn('[facts] not read:', error.message)
      return ''
    })
    if (!text) return
    const lines = text.split('\n')
    let count = 0
    for (const line of lines) {
      if (!line) continue
      count += 1
      const entry = readLine(line)
      if (entry) rows.set(entry[0], entry[1])
    }
    /* A cut-off last line has no end of its own: rewritten, or the next row would be glued to it. */
    if (!text.endsWith('\n') || count > rows.size * WASTE) await rewrite()
  }

  const destroy = async (): Promise<void> => {
    isDestroyed = true
    if (timer) clearTimeout(timer)
    timer = null
    unwritten = ''
    /* A read still under way would put its rows back, and a write its lines. */
    await loading
    await writing
    rows.clear()
    await Promise.all([file, temporary].map((path) => rm(path, { force: true })))
  }

  return {
    load: () => (loading ??= read()),
    get: (key) => rows.get(key),
    put: (key, row) => {
      if (isDestroyed) return
      rows.set(key, row)
      unwritten += toLine(key, row)
      timer ??= setTimeout(() => void flush(), WRITE_DELAY_MS)
      for (const listener of listeners) listener(key)
    },
    onPut: (listener) => {
      listeners.push(listener)
    },
    flush,
    destroy
  }
}
