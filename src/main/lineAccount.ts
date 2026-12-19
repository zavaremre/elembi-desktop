import {
  lineUsageVerdict,
  readLineAccount,
  type LineAccount,
  type LineUsage,
  type LineUsageMoment,
  type OwnStream
} from '../shared/lineUsage'

/**
 * The last account answer the panel gave and the streams this app played, kept so the interface can say
 * whether the line is taken without asking the panel anything (src/shared/lineUsage.ts decides). Filled only
 * from answers already being read: the launch/Settings status, the window-focus line check and the one check
 * after a stream fails. Memory only: an answer this old after a restart would be past its ten minutes anyway.
 */

/** Enough to cover a snapshot taken a few plays back; older streams cannot bear on a fresh answer. */
const KEPT_STREAMS = 8

let account: LineAccount | null = null
/** The `user_info` object last read, so a cached answer handed out again does not pass for a new one. */
let lastAnswer: unknown = null
let streams: OwnStream[] = []

/** Keeps a `user_info` answer the panel just gave; the same object again (an HTTP-cache hit) changes nothing. */
export function noteAccountAnswer(userInfo: unknown, afterStreamFailure = false, now = Date.now()): void {
  if (userInfo === lastAnswer) return
  const read = readLineAccount(userInfo, now, afterStreamFailure)
  if (!read) return
  lastAnswer = userInfo
  account = read
}

/** A stream started showing pictures here (true) or was closed (false). */
export function noteOwnStream(open: boolean, now = Date.now()): void {
  const playing = streams.find((stream) => stream.closedAt === null)
  if (playing) playing.closedAt = now
  if (open) streams.push({ openedAt: now, closedAt: null })
  streams = streams.slice(-KEPT_STREAMS)
}

/** What the kept answer says about the line now; never a request. */
export function lineUsage(moment: LineUsageMoment, now = Date.now()): LineUsage {
  return lineUsageVerdict(account, streams, now, moment)
}

/** The kept answer for Settings, or null before the panel has answered. */
export function lineAccount(): LineAccount | null {
  return account
}

/** Another subscription: its answer and streams say nothing about the new line. */
export function forgetLineAccount(): void {
  account = null
  lastAnswer = null
  streams = []
}
