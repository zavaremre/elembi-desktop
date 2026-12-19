import { version } from '../../package.json'

/*
 * The name every request to the provider carries.
 *
 * Node's fetch says "node" (undici's default) and ffmpeg says "Lavf/…". A panel's firewall
 * takes a client it cannot place as a player for a bot and locks the address out; the
 * 2026-12-10 ban came from such clients. Elembi names itself honestly and the same way on
 * every request, so a panel sees one steady player. It never poses as another player or a
 * browser. TMDB, the sports feed and the update check keep their own.
 */

const PLATFORM_NAMES: Partial<Record<NodeJS.Platform, string>> = {
  darwin: 'macOS',
  win32: 'Windows',
  linux: 'Linux'
}

export function panelUserAgent(appVersion: string = version, platform: NodeJS.Platform = process.platform): string {
  return `Elembi/${appVersion} (${PLATFORM_NAMES[platform] ?? platform}; Electron)`
}

export const PANEL_USER_AGENT = panelUserAgent()

/*
 * Headers that are a browser's, not a player's. Node's fetch added all of these on its own (accept-language "*",
 * sec-fetch-mode "cors"); OkHttp and NSURLSession, which the phones use, send none of them.
 */
const BROWSER_ONLY = /^(sec-|accept-language$|origin$|referer$|cookie$)/i
/* Set here and nowhere else: the app's name, what it accepts, and the connection it keeps. */
const OWN = new Set(['host', 'user-agent', 'accept', 'accept-encoding', 'connection'])

/**
 * The header lines of a request to the panel, in the order they are sent: what a plain media player sends (OkHttp
 * sends the same set) and nothing a browser adds. Extra headers a caller passes follow, except the ones set here and
 * browser-only ones.
 */
export function panelRequestHeaders(host: string, extra?: Record<string, string>): [string, string][] {
  const lines: [string, string][] = [
    ['Host', host],
    ['User-Agent', PANEL_USER_AGENT],
    ['Accept', '*/*'],
    ['Accept-Encoding', 'gzip'],
    ['Connection', 'keep-alive']
  ]
  for (const [name, value] of Object.entries(extra ?? {})) {
    if (!OWN.has(name.toLowerCase()) && !BROWSER_ONLY.test(name)) lines.push([name, value])
  }
  return lines
}

/** ffmpeg/ffprobe options that name the app when they read a stream over HTTP; placed before `-i`. */
export function streamInputArgs(src: string): string[] {
  return /^https?:/i.test(src) ? ['-user_agent', PANEL_USER_AGENT] : []
}
