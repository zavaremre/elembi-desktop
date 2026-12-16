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

/** Headers for a request to the panel, with the app's name set over any the caller passed. */
export function panelHeaders(headers?: RequestInit['headers']): Headers {
  const merged = new Headers(headers)
  merged.set('User-Agent', PANEL_USER_AGENT)
  return merged
}

/** ffmpeg/ffprobe options that name the app when they read a stream over HTTP; placed before `-i`. */
export function streamInputArgs(src: string): string[] {
  return /^https?:/i.test(src) ? ['-user_agent', PANEL_USER_AGENT] : []
}
