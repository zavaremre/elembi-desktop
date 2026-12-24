import { app, safeStorage } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { accountKey } from './accountKey'

export interface Config {
  TMDB_TOKEN: string
  TMDB_KEY: string
  TMDB_LANG: string
  TMDB_REGION: string
  XTREAM_HOST: string
  XTREAM_USER: string
  XTREAM_PASS: string
  XTREAM_OUTPUT: string
  /** Requests per minute allowed to the panel; it locks out bursts. */
  XTREAM_MAX_PER_MINUTE: string
  /** Interface language. Empty means follow the system. */
  UI_LANG: string
  /** '0' switches off the release check, and with it the only call to GitHub. */
  UPDATE_CHECK: string
  /** '1' once the viewer said they are over 18 (decision 2026-12-19); '' until then and after "Onayı kaldır". */
  ADULT_CONFIRMED: string
  /** '0' while the viewer keeps no watch history: nothing is written to it and what it holds is not read (store.ts). */
  WATCH_HISTORY: string
}

/*
 * The TMDB read token the store builds ship with, put in by the build from a
 * CI secret and never written in the repository. A store reviewer, and every
 * viewer after them, would otherwise meet an app whose artwork, rows and
 * detail pages are empty until they sign up for a developer account. The
 * token is read-only and reaches only public film data; it is still in the
 * package for anyone who looks, which is the trade accepted for this. The
 * viewer is never asked for a key of their own (Emre, 2026-12-16).
 */
declare const __ELEMBI_TMDB_TOKEN__: string | undefined
const BUILT_IN_TMDB_TOKEN = typeof __ELEMBI_TMDB_TOKEN__ === 'string' ? __ELEMBI_TMDB_TOKEN__ : ''

/** Written to disk only through the system's keychain (see seal). */
const SECRET_KEYS = ['XTREAM_PASS'] as const
const SEALED = 'enc:v1:'

const DEFAULTS: Config = {
  TMDB_TOKEN: BUILT_IN_TMDB_TOKEN,
  TMDB_KEY: '',
  TMDB_LANG: 'tr-TR',
  TMDB_REGION: 'TR',
  XTREAM_HOST: '',
  XTREAM_USER: '',
  XTREAM_PASS: '',
  XTREAM_OUTPUT: 'hls',
  XTREAM_MAX_PER_MINUTE: '60',
  /*
   * Empty means follow the system. The renderer sets TMDB_LANG alongside this,
   * so artwork and overviews follow the interface; that costs provider matches
   * — measured 45 down to 33 on English titles, since the panel names its
   * films in Turkish — which is the trade for an interface someone can read.
   */
  UI_LANG: '',
  /*
   * On by default: a build nobody knows is stale is worse than one request a
   * day to api.github.com, which the privacy page names. Turning it off stops
   * the request being made at all rather than hiding the result.
   */
  UPDATE_CHECK: '1',
  ADULT_CONFIRMED: '',
  WATCH_HISTORY: '1'
}

function parseEnv(text: string): Partial<Config> {
  const out: Record<string, string> = {}
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq < 1) continue
    out[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '')
  }
  return out as Partial<Config>
}

const userFile = (): string => join(app.getPath('userData'), 'config.json')

/**
 * Encrypts a secret with the system's keychain — Keychain on macOS, DPAPI on
 * Windows, the Secret Service on Linux — so config.json no longer holds the
 * panel password in the clear. Where there is no keychain to ask (a Linux
 * session without one), the value is kept as it was rather than lost.
 */
function seal(value: string): string {
  if (!value || !safeStorage.isEncryptionAvailable()) return value
  return SEALED + safeStorage.encryptString(value).toString('base64')
}

/**
 * The reverse of seal. A value written before sealing existed passes through
 * and is sealed on the next write. One that no longer decrypts — the keychain
 * entry was removed — reads as empty, which sends the viewer back to setup
 * rather than sending garbage to the panel as a password.
 */
function unseal(value: string): string {
  if (!value.startsWith(SEALED)) return value
  try {
    return safeStorage.decryptString(Buffer.from(value.slice(SEALED.length), 'base64'))
  } catch {
    return ''
  }
}

/*
 * The TMDB key belongs to the build (or a developer's .env), never to the
 * viewer's settings: older versions let the viewer type one in, and a stale
 * or mistyped key kept there would override the bundled one and leave every
 * poster blank. It is dropped when read and never written back.
 */
const BUILD_ONLY_KEYS = ['TMDB_TOKEN', 'TMDB_KEY'] as const

function writeUserFile(values: Partial<Config>): void {
  const out: Record<string, string> = { ...values }
  for (const key of BUILD_ONLY_KEYS) delete out[key]
  for (const key of SECRET_KEYS) if (out[key]) out[key] = seal(out[key])
  writeFileSync(userFile(), JSON.stringify(out, null, 2))
}

function readUserFile(): Partial<Config> {
  if (!existsSync(userFile())) return {}
  const raw = JSON.parse(readFileSync(userFile(), 'utf8')) as Partial<Config>
  const values: Partial<Config> = { ...raw }
  for (const key of SECRET_KEYS) {
    const stored = raw[key]
    if (stored) values[key] = unseal(stored)
  }
  const staleKey = BUILD_ONLY_KEYS.some((key) => raw[key] !== undefined)
  for (const key of BUILD_ONLY_KEYS) delete values[key]
  /* A file from before sealing is rewritten once, so the password stops
     sitting on disk in the clear from this launch on; one holding a TMDB key
     from an older version is rewritten without it. */
  const plain = SECRET_KEYS.some((key) => raw[key] && !raw[key]?.startsWith(SEALED))
  if ((plain && safeStorage.isEncryptionAvailable()) || staleKey) writeUserFile(values)
  return values
}

/*
 * The subscription is never read from the project's .env. A developer's .env written in October still held the
 * password changed on 2026-12-10, and a dev profile with no saved subscription fell back to it: every launch sent
 * the old password, which this panel answers by resetting the connection, so the app reported the provider
 * unreachable (21:09, 21:12, 21:19 on 2026-12-19) while the same account, entered in the app, was answered at
 * 21:13. The subscription is entered in the app and kept in the profile; a test build passes a fake panel through
 * the process environment (XTREAM_HOST/USER/PASS), which stays.
 */
const SUBSCRIPTION_KEYS = ['XTREAM_HOST', 'XTREAM_USER', 'XTREAM_PASS'] as const

/** What the project's .env may set: anything but the subscription. */
export function fromProjectEnv(text: string): Partial<Config> {
  const values = parseEnv(text)
  for (const key of SUBSCRIPTION_KEYS) delete values[key]
  return values
}

/** Precedence: userData/config.json > process.env > project .env (no subscription) > defaults. */
function load(): Config {
  const fromEnvFile = (() => {
    for (const p of [resolve(process.cwd(), '.env'), join(app.getAppPath(), '.env')]) {
      if (existsSync(p)) return fromProjectEnv(readFileSync(p, 'utf8'))
    }
    return {}
  })()

  const fromUser = readUserFile()

  const fromProcess: Partial<Config> = {}
  for (const k of Object.keys(DEFAULTS) as (keyof Config)[]) {
    const v = process.env[k]
    if (v) fromProcess[k] = v
  }

  return { ...DEFAULTS, ...fromEnvFile, ...fromProcess, ...fromUser }
}

let cache: Config | null = null

export function config(): Config {
  if (!cache) cache = load()
  return cache
}

/**
 * The saved subscription as a key, for whatever is kept per subscription: the
 * guide, the catalogue and the line's health are another panel's once the
 * subscription changes. The password stays out of it.
 */
export function savedAccount(): string {
  const { XTREAM_HOST, XTREAM_USER } = config()
  return accountKey(XTREAM_HOST, XTREAM_USER)
}

/** Whether the viewer lets the app keep a watch history; on until they switch it off. */
export function keepsWatchHistory(): boolean {
  return config().WATCH_HISTORY !== '0'
}

export function patchConfig(patch: Partial<Config>): Config {
  const allowed: Partial<Config> = { ...patch }
  for (const key of BUILD_ONLY_KEYS) delete allowed[key]
  const next = { ...config(), ...allowed }
  cache = next
  writeUserFile(next)
  return next
}
