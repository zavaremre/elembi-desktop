import { t } from './i18n'

export type StreamFailure =
  /** The provider's server answered with an error of its own (5xx). */
  | 'server'
  | 'rateLimited'
  | 'refused'
  | 'missing'
  | 'network'
  /** An answer that is not a video: panels say "line full" this way too, under a status ffmpeg takes for success. */
  | 'unreadable'
  | 'timeout'
  /** ffmpeg itself could not be started. */
  | 'notRun'
  | 'unknown'

/** What ffmpeg writes for each, the most telling first: a refused stream ends in several lines at once. */
const SIGNS: readonly [StreamFailure, RegExp][] = [
  ['rateLimited', /\b429 Too Many Requests/i],
  ['server', /HTTP error 5\d\d|Server returned 5XX/i],
  ['missing', /\b404 Not Found/i],
  ['refused', /\b401 Unauthorized|\b403 Forbidden|Server returned 4\d\d|Server returned 4XX/i],
  [
    'network',
    /Connection (refused|reset|timed out)|Network is unreachable|No route to host|Failed to resolve hostname|Operation timed out|Input\/output error|Error number -(100\d\d|138) occurred/i
  ],
  ['unreadable', /Invalid data found when processing input/i]
]

export function streamFailure(output: string): StreamFailure {
  return SIGNS.find(([, sign]) => sign.test(output))?.[0] ?? 'unknown'
}

/** Worth asking for again shortly. The others would only be refused again, and a panel counts every refusal. */
export const isMomentary = (failure: StreamFailure): boolean =>
  failure === 'server' || failure === 'network' || failure === 'unreadable'

/** What the player says. ffmpeg's own words never reach the screen: they are technical, English and carry the address. */
export function streamFailureText(failure: StreamFailure): string {
  switch (failure) {
    case 'server':
    case 'unreadable':
      return t('err.streamBusy')
    case 'rateLimited':
      return t('err.http.rateLimited')
    case 'refused':
      return t('err.http.providerRefused')
    case 'network':
      return t('err.net.noConnection', { where: t('err.where.provider') })
    case 'timeout':
      return t('err.net.timeout', { where: t('err.where.provider') })
    case 'notRun':
      return t('err.localStart')
    case 'missing':
    case 'unknown':
      return t('err.streamFailed')
  }
}

const ADDRESS = /\b[a-z][a-z0-9+.-]*:\/\/\S+/gi
const LOGGED_LINES = 4

const hostOf = (src: string): string | null => {
  try {
    return new URL(src).hostname || null
  } catch {
    return null
  }
}

/** ffmpeg's last lines for the log, without the stream's address: it holds the username and the password. */
export function technicalDetail(output: string, src: string): string {
  const host = hostOf(src)
  const lines = output
    .replace(ADDRESS, '<address>')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(-LOGGED_LINES)
    .join(' | ')
  return host ? lines.replaceAll(host, '<host>') : lines
}
