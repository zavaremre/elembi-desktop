import { createHash } from 'node:crypto'
import { createConnection, createServer, type Server } from 'node:net'

/*
 * One Elembi per panel account on this computer, whichever copy and whichever profile.
 *
 * Electron's single instance lock lives in the profile folder, so it only stops a second window of the same
 * profile. On 2026-12-19 a development build (its profile in ~/Library/Application Support) and the App Store
 * build (its profile inside the sandbox's container) ran side by side for two days against the same panel, each
 * with its own line state and its own requests, which is how the address gets held. A profile folder cannot be
 * shared across the sandbox, but the loopback network can: the first copy listens on a port derived from the
 * account, and a later copy that finds it taken asks who is there. A copy pointed at another panel (a test build
 * on the fake panel) gets another port and runs freely.
 */

/* Below the ephemeral range macOS, Windows and Linux hand out to outgoing connections. */
const PORT_BASE = 41_000
const PORT_SPAN = 8_000
const HELLO = 'elembi-lock?'
const HELD = 'elembi-lock!'
const ANSWER_TIMEOUT_MS = 1_500

/** The account as the lock knows it: the panel's host and the user, never the password. */
export function lockKey(host: string, user: string): string {
  let normal = host.trim().toLowerCase()
  try {
    normal = new URL(normal).host
  } catch {
    /* Not a URL yet; the text as typed still names the panel. */
  }
  return createHash('sha256').update(`${normal}|${user.trim()}`).digest('hex')
}

export function lockPort(key: string): number {
  return PORT_BASE + (Number.parseInt(key.slice(0, 8), 16) % PORT_SPAN)
}

export interface AccountLock {
  release: () => Promise<void>
}

export type LockResult = { held: false; lock: AccountLock } | { held: true }

/** Asks whoever listens on the port whether it is an Elembi holding this account; it is told to come forward. */
function askHolder(port: number, key: string): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createConnection({ host: '127.0.0.1', port })
    let answer = ''
    const done = (held: boolean): void => {
      socket.destroy()
      resolve(held)
    }
    socket.setTimeout(ANSWER_TIMEOUT_MS, () => done(false))
    socket.on('error', () => done(false))
    socket.on('connect', () => socket.write(`${HELLO}${key}\n`))
    socket.on('data', (chunk) => {
      answer += chunk.toString('utf8')
      if (answer.includes('\n')) done(answer.trim() === `${HELD}${key}`)
    })
    socket.on('end', () => done(false))
  })
}

function listen(port: number, key: string, onSecondCopy: () => void): Promise<Server | null> {
  return new Promise((resolve) => {
    const server = createServer((socket) => {
      let text = ''
      socket.setTimeout(ANSWER_TIMEOUT_MS, () => socket.destroy())
      socket.on('error', () => socket.destroy())
      socket.on('data', (chunk) => {
        text += chunk.toString('utf8')
        if (!text.includes('\n')) return
        const asked = text.trim()
        if (asked === `${HELLO}${key}`) {
          socket.end(`${HELD}${key}\n`)
          onSecondCopy()
        } else {
          socket.end('\n')
        }
      })
    })
    server.once('error', () => resolve(null))
    server.listen({ host: '127.0.0.1', port, exclusive: true }, () => resolve(server))
  })
}

/**
 * Takes the account's lock, or finds that another Elembi holds it (that copy is told, so it can bring its window
 * forward). A port taken by something that is not Elembi does not stop the app: the lock is a safeguard, not a
 * reason to refuse to start.
 */
export async function acquireAccountLock(key: string, onSecondCopy: () => void): Promise<LockResult> {
  const port = lockPort(key)
  const server = await listen(port, key, onSecondCopy)
  if (server) {
    server.unref()
    return {
      held: false,
      lock: { release: () => new Promise<void>((resolve) => server.close(() => resolve())) }
    }
  }
  if (await askHolder(port, key)) return { held: true }
  return { held: false, lock: { release: async () => {} } }
}

let current: { key: string; lock: AccountLock } | null = null
let comeForward: () => void = () => {}

/** What to do when a later copy finds this one holding the account: bring the window forward. */
export function onSecondCopy(listener: () => void): void {
  comeForward = listener
}

/**
 * Holds the lock for the account this copy now talks to, letting go of the one it held before. False when another
 * Elembi already holds it; nothing is changed then. No account (setup not done) holds nothing.
 */
export async function holdAccount(host: string, user: string): Promise<boolean> {
  if (!host || !user) return true
  const key = lockKey(host, user)
  if (current?.key === key) return true
  const result = await acquireAccountLock(key, () => comeForward())
  if (result.held) return false
  const previous = current
  current = { key, lock: result.lock }
  await previous?.lock.release()
  return true
}

/** Lets go of the account: a copy without a subscription must not keep another one from using it. */
export async function releaseAccount(): Promise<void> {
  const previous = current
  current = null
  await previous?.lock.release()
}
