import { app } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { savedAccount } from './config'
import { t } from './i18n'
import { current, healthAfter, isDrop, LINE_OK, mayAskPanel, minutesLeft, restoredHealth, type FailureKind } from './lineHealth'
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
  const before = lineHealth()
  health = next
  healthAccount = savedAccount()
  if (JSON.stringify(before) === JSON.stringify(next)) return
  save(next, cause)
  for (const listener of listeners) listener(next)
}

/** Records how a request to the saved panel failed; failures that say nothing about the line change nothing. */
export function noteFailure(kind: FailureKind, reason = '', detail = ''): void {
  const now = Date.now()
  const next = healthAfter(kind, now, lastDropAt)
  if (isDrop(kind)) lastDropAt = now
  if (!next) return
  if (next.state !== lineHealth().state) console.warn(`[line] ${next.state} after ${kind}: ${detail || reason}`)
  setLineHealth(next, { kind, reason, at: new Date(now).toISOString(), ...(detail ? { detail } : {}) })
}

export function noteAnswer(): void {
  lastDropAt = null
  if (lineHealth().state !== 'ok') setLineHealth(LINE_OK)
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
  if (state.state === 'blocked') return new Error(t('line.blocked', { n: minutesLeft(state, now) }))
  return new Error(t('line.unreachable', { n: minutesLeft(state, now) }))
}
