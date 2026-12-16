import { describe, expect, it } from 'vitest'
import { version } from '../../package.json'
import { PANEL_USER_AGENT, panelHeaders, panelUserAgent, streamInputArgs } from './userAgent'

describe('panel user agent', () => {
  it('names the app, its version and the platform, and nothing else', () => {
    expect(panelUserAgent('0.12.1', 'darwin')).toBe('Elembi/0.12.1 (macOS; Electron)')
    expect(panelUserAgent('0.12.1', 'win32')).toBe('Elembi/0.12.1 (Windows; Electron)')
    expect(panelUserAgent('0.12.1', 'linux')).toBe('Elembi/0.12.1 (Linux; Electron)')
  })

  it('carries the version the app ships with and never poses as a browser', () => {
    expect(PANEL_USER_AGENT.startsWith(`Elembi/${version} (`)).toBe(true)
    expect(PANEL_USER_AGENT).not.toMatch(/Mozilla|Chrome|Safari|VLC|Kodi|node/i)
  })

  it('sets the name over a caller header and keeps the rest', () => {
    const headers = panelHeaders({ 'user-agent': 'node', Accept: 'application/json' })
    expect(headers.get('User-Agent')).toBe(PANEL_USER_AGENT)
    expect(headers.get('Accept')).toBe('application/json')
  })

  it('names the app to ffmpeg only for a stream read over HTTP', () => {
    expect(streamInputArgs('http://panel.example:8080/live/u/p/1.ts')).toEqual(['-user_agent', PANEL_USER_AGENT])
    expect(streamInputArgs('/tmp/local.mkv')).toEqual([])
  })
})
