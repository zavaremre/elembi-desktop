import { app } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { savedAccount } from './config'
import { t } from './i18n'
import {
  CREDENTIALS_HINT_AFTER_CUTS,
  current,
  healthAfter,
  isDrop,
  LINE_OK,
  mayAskPanel,
  minutesLeft,
  restoredHealth,
  withHint,
  type FailureKind
} from './lineHealth'
import type { LineHealth } from '../shared/types'

/*
 * The line's state for the saved subscription, kept on disk: a restart must not
 * send a refused password again, nor knock on an address the panel is holding.
 * Tied to the host and user it was learnt for, so a new subscription starts clean.
 */
interface Saved {
  account: string
  health: LineHealth
  /**
   * What the panel did to put the line in this state: the failure's kind, its readable reason (an HTTP status or a
   * network error, never a URL or a password) and when. Read by nobody in the app; it is there so a held line can be
   * explained afterwards from the profile, which on 2026-12-17 it could not.
   */
  cause?: { kind: FailureKind; reason: string; at: string; detail?: string }
}

const file = (): string => join(app.getPath('userData'), 'line-health.json')

const accountKey = (host: string, user: string): string => `${host}|${user}`

let health: LineHealth | null = null
/* The account `health` was learnt for; a subscription saved any other way starts from its own record. */
let healthAccount = ''
const listeners = new Set<(health: LineHealth) => void>()
/* When the panel last dropped a connection; an answer clears it. In memory only: a restart allows one short pause again. */
let lastDropAt: number | null = null
/*
 * Login checks the panel cut in a row (lineHealth.ts isLoginCut); an answer of any kind, new details or a refusal clear
 * it. In memory only: the hint it leads to is kept with the line's record, so a restart still shows it.
 */
let loginCuts = 0

function load(): LineHealth {
  try {
    if (!existsSync(file())) return LINE_OK
    const saved = JSON.parse(readFileSync(file(), 'utf8')) as Partial<Saved>
    if (saved.account !== savedAccount()) return LINE_OK
    return restoredHealth(saved.health, Date.now())
  } catch {
    /* An unreadable record is no record: the next request finds out afresh. */
    return LINE_OK
  }
}

function save(next: LineHealth, cause?: Saved['cause']): void {
  try {
    writeFileSync(file(), JSON.stringify({ account: savedAccount(), health: next, cause } satisfies Saved))
  } catch {
    /* Kept in memory for this run; only a restart forgets it. */
  }
}

/** The line as it stands now; a pause that has run out reads as ok. */
export function lineHealth(): LineHealth {
  if (health === null || healthAccount !== savedAccount()) {
    health = load()
    healthAccount = savedAccount()
  }
  return current(health, Date.now())
}

export function setLineHealth(next: LineHealth, cause?: Saved['cause']): void {
  /* A working line or the panel's own refusal ends the run of cut logins; neither leaves anything to suspect. */
  if ((next.state === 'ok' && !next.hint) || next.state === 'badCredentials') loginCuts = 0
  const before = lineHealth()
  health = next
  healthAccount = savedAccount()
  if (JSON.stringify(before) === JSON.stringify(next)) return
  save(next, cause)
  for (const listener of listeners) listener(next)
}

/**
 * The panel cut a login check of the saved subscription before answering (ratelimit.ts counts it before deciding to
 * try again). Nothing is sent for it: only the checks the app makes anyway are counted.
 */
export function noteLoginCut(): void {
  loginCuts += 1
}

/**
 * Records how a request to the saved panel failed; failures that say nothing about the line change nothing. Once the
 * login has been cut twice in a row the line carries the credentials hint, and keeps it through later failures until
 * the panel answers or new details are saved.
 */
export function noteFailure(kind: FailureKind, reason = '', detail = ''): void {
  const now = Date.now()
  const held = healthAfter(kind, now, lastDropAt)
  if (isDrop(kind)) lastDropAt = now
  if (!held) return
  const suspect = loginCuts >= CREDENTIALS_HINT_AFTER_CUTS || lineHealth().hint === 'credentials'
  const next = withHint(held, suspect ? 'credentials' : undefined)
  if (next.state !== lineHealth().state) console.warn(`[line] ${next.state}${suspect ? ' (credentials hint)' : ''} after ${kind}: ${detail || reason}`)
  setLineHealth(next, { kind, reason, at: new Date(now).toISOString(), ...(detail ? { detail } : {}) })
}

export function noteAnswer(): void {
  lastDropAt = null
  loginCuts = 0
  const health = lineHealth()
  if (health.state !== 'ok' || health.hint) setLineHealth(LINE_OK)
}

export function onLineHealth(listener: (health: LineHealth) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function mayAskSavedPanel(): boolean {
  return mayAskPanel(lineHealth(), Date.now())
}

/** True for the subscription already saved, so a password re-entry keeps its catalogue and record. */
export function isSavedAccount(host: string, user: string): boolean {
  return accountKey(host, user) === savedAccount()
}

/** The error a held-back request fails with, naming why nothing was sent. */
export function heldBackError(): Error {
  const now = Date.now()
  const state = lineHealth()
  if (state.state === 'badCredentials') return new Error(t('line.badCredentials'))
  /* Never "blocked" or "unreachable" while the cut logins point at the details: that is what sent the viewer astray. */
  if (state.hint === 'credentials') return new Error(t('line.hint.held', { n: minutesLeft(state, now) }))
  if (state.state === 'blocked') return new Error(t('line.blocked', { n: minutesLeft(state, now) }))
  return new Error(t('line.unreachable', { n: minutesLeft(state, now) }))
}
