import type { Key } from '@shared/i18n'
import type { LineHealth } from '@shared/types'
import type { NoticeIcon } from '@/components/NoticeCard'

/*
 * One cause, one message (decision 2026-12-20). A page that has nothing to show because of the line (cut logins, a
 * refused password, a block, an outage, no internet) or because every list it draws failed says so once, large, in its
 * middle; a page that still has something to show keeps it and the cause is said once, in the notice at the bottom.
 * Rows that fail for one reason never stand there one error card each. Display only: nothing here asks anybody.
 */

/** Why the page cannot show what it should, most pressing first. */
export type ProblemCause =
  /* The computer itself is offline: everything else follows from it. `reloads`: the page loads by itself once back. */
  | { kind: 'offline'; reloads: boolean }
  /* The login was cut twice in a row; waitMs is what is left of the pause, 0 once the panel may be asked. */
  | { kind: 'credentials'; waitMs: number }
  | { kind: 'badCredentials' }
  | { kind: 'blocked'; waitMs: number }
  | { kind: 'unreachable'; waitMs: number }
  /* A block or an outage whose pause has run out: the panel may be asked again. */
  | { kind: 'waitOver' }
  /* The line holds nothing against the panel but the page's lists failed; the message is the main process's own. */
  | { kind: 'failed'; message: string }
  /* TMDB failed and nothing else is on the page (Home only). */
  | { kind: 'tmdb'; message: string }

export interface ProblemInput {
  line: LineHealth
  online: boolean
  /** The first failure of the page's own lists from the panel, as the main process worded it. */
  catalogueError: string | null
  /** TMDB's failure, given only when the page would otherwise be empty because of it. */
  tmdbError?: string | null
  /** When the page last reloaded by itself on a reconnect (mayReloadOnReconnect), null if never. */
  reloadedAt?: number | null
  now: number
}

/** At most one reload by itself on a reconnect in this long: a Wi-Fi that drops and comes back must not repeat it. */
export const RECONNECT_RELOAD_EVERY_MS = 10 * 60_000

/**
 * Whether the empty page that said "no internet" may load by itself now that the network is back (the page's own
 * reload: a login and the lists). Never while the line is held or the details are suspect (a pause, a block, cut
 * logins, a refused password): the gate would hold it or the panel would cut the same login again. At most once in
 * RECONNECT_RELOAD_EVERY_MS: a panel's firewall reads a login and six lists on every flap as a bot. Otherwise the
 * page keeps its "Tekrar dene".
 */
export function mayReloadOnReconnect({ line, now, reloadedAt = null }: { line: LineHealth; now: number; reloadedAt?: number | null }): boolean {
  if (line.hint === 'credentials' || line.state === 'badCredentials') return false
  if ((line.state === 'blocked' || line.state === 'unreachable') && line.until > now) return false
  return reloadedAt === null || now - reloadedAt >= RECONNECT_RELOAD_EVERY_MS
}

export function problemCause({ line, online, catalogueError, tmdbError = null, reloadedAt = null, now }: ProblemInput): ProblemCause | null {
  if (!online) return { kind: 'offline', reloads: mayReloadOnReconnect({ line, now, reloadedAt }) }
  const held = line.state === 'blocked' || line.state === 'unreachable'
  const left = held ? Math.max(0, line.until - now) : 0
  /* Cut logins point at the details whatever pause came with them, and the hint stays past the pause. */
  if (line.hint === 'credentials') return { kind: 'credentials', waitMs: left }
  if (line.state === 'badCredentials') return { kind: 'badCredentials' }
  if (line.state === 'blocked' && left > 0) return { kind: 'blocked', waitMs: left }
  if (line.state === 'unreachable' && left > 0) return { kind: 'unreachable', waitMs: left }
  if (held) return { kind: 'waitOver' }
  if (catalogueError) return { kind: 'failed', message: catalogueError }
  if (tmdbError) return { kind: 'tmdb', message: tmdbError }
  return null
}

/** A page's own lists from the panel, taken together. */
export interface CatalogueState {
  loading: boolean
  error: string | null
  /** Nothing in any of them, loaded, failed or held. */
  empty: boolean
}

export function catalogueState(lists: { data: readonly unknown[] | null; error: string | null; loading: boolean }[]): CatalogueState {
  return {
    loading: lists.some((list) => list.loading),
    error: lists.find((list) => list.error)?.error ?? null,
    empty: lists.every((list) => (list.data?.length ?? 0) === 0)
  }
}

/**
 * How a cause is shown on a page: `page` stands in for the page (nothing to show), `notice` leaves the page and says it
 * at the bottom, `pending` says nothing yet while an empty page's lists are still on their way, so the bottom notice
 * is not shown for a moment and then replaced by the big one.
 */
export type ProblemMode = 'page' | 'notice' | 'pending'

export function problemMode(cause: ProblemCause | null, catalogue: CatalogueState | null): ProblemMode | null {
  if (!cause) return null
  /* Not one of the pages that stand on the catalogue (a title's page, Settings): the notice as ever. */
  if (!catalogue || !catalogue.empty) return 'notice'
  return catalogue.loading ? 'pending' : 'page'
}

export type ProblemActionId = 'update' | 'retryLine' | 'refresh'

export interface ProblemView {
  icon: NoticeIcon
  /** Never a countdown: the title and text are what a screen reader hears, once; the time left goes under them. */
  title: Key
  /** A text of the table, or a failure as the main process already worded it (never with a status code). */
  body: { key: Key } | { text: string }
  /** What is left of a pause: shown under the text, and the retry waits for it. */
  waitMs: number
  /** The strong one first. */
  actions: { id: ProblemActionId; disabled: boolean }[]
}

/** The words and buttons for a cause, the same family as the bottom notice (LineNotice), only larger. */
export function problemView(cause: ProblemCause): ProblemView {
  switch (cause.kind) {
    case 'offline':
      /* Nothing to press while offline; it says whether the page will load by itself or keep its "Tekrar dene" once back. */
      return {
        icon: 'offline',
        title: 'problem.offline.title',
        body: { key: cause.reloads ? 'problem.offline.body' : 'problem.offline.bodyRetry' },
        waitMs: 0,
        actions: []
      }
    case 'credentials':
      return {
        icon: 'lock',
        title: 'line.hint.title',
        body: { key: 'line.hint.body' },
        waitMs: cause.waitMs,
        actions: [
          { id: 'update', disabled: false },
          { id: 'retryLine', disabled: cause.waitMs > 0 }
        ]
      }
    case 'badCredentials':
      return {
        icon: 'lock',
        title: 'line.badCredentials',
        body: { key: 'line.badCredentialsBody' },
        waitMs: 0,
        actions: [{ id: 'update', disabled: false }]
      }
    case 'blocked':
      /* No "try now" during a block (decision 2026-12-14): the time left, then the retry of the pause that ran out. */
      return { icon: 'lock', title: 'problem.blocked.title', body: { key: 'line.blockedBody' }, waitMs: cause.waitMs, actions: [] }
    case 'unreachable':
      return {
        icon: 'offline',
        title: 'problem.unreachable.title',
        body: { key: 'problem.unreachable.body' },
        waitMs: cause.waitMs,
        actions: [{ id: 'refresh', disabled: cause.waitMs > 0 }]
      }
    case 'waitOver':
      return { icon: 'offline', title: 'toast.failed', body: { key: 'problem.waitOver' }, waitMs: 0, actions: [{ id: 'refresh', disabled: false }] }
    case 'failed':
      return { icon: 'offline', title: 'toast.failed', body: { text: cause.message }, waitMs: 0, actions: [{ id: 'refresh', disabled: false }] }
    case 'tmdb':
      /* TMDB's rows try again by themselves (useHomeData), so a button would only send what is already on its way. */
      return { icon: 'alert', title: 'problem.tmdb.title', body: { text: cause.message }, waitMs: 0, actions: [] }
  }
}

/** One row that may have failed, by its key on the page and its heading. */
export interface RowFailure {
  key: string
  title: string
  error: string | null
}

export interface RowsProblem {
  /** Failed rows, drawn as nothing. */
  hidden: Set<string>
  /** Failed rows still drawn as placeholders, while the page's other lists are on their way. */
  waiting: Set<string>
  /** The one calm line standing where the first failed row was, naming every failed row once. */
  calm: { at: string; titles: string[]; message: string } | null
  /** Nothing else is on the page: its one big notice, with this reason. */
  page: string | null
}

const NO_ROWS_PROBLEM: RowsProblem = { hidden: new Set(), waiting: new Set(), calm: null, page: null }

/**
 * Rows that failed for one reason (TMDB's popular films and series) say it once. `explained`: a notice already names
 * the cause (no internet), so the rows only step aside. `otherContent`: anything else is on the page. `settled`: the
 * page's other lists have answered; until then a failed row waits as a placeholder, so a calm line is not drawn for a
 * moment before the page turns out to be empty.
 */
export function rowsProblem(rows: RowFailure[], { explained, otherContent, settled }: { explained: boolean; otherContent: boolean; settled: boolean }): RowsProblem {
  const failed = rows.filter((row): row is RowFailure & { error: string } => Boolean(row.error))
  if (failed.length === 0) return NO_ROWS_PROBLEM
  const keys = new Set(failed.map((row) => row.key))
  if (explained) return { hidden: keys, waiting: new Set(), calm: null, page: null }
  if (!settled) return { hidden: new Set(), waiting: keys, calm: null, page: null }
  const message = failed[0].error
  if (!otherContent) return { hidden: keys, waiting: new Set(), calm: null, page: message }
  return { hidden: keys, waiting: new Set(), calm: { at: failed[0].key, titles: failed.map((row) => row.title), message }, page: null }
}
