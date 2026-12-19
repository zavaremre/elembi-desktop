import { describe, expect, it } from 'vitest'
import { version } from '../../package.json'
import { PANEL_USER_AGENT, panelRequestHeaders, panelUserAgent, streamInputArgs } from './userAgent'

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

  it('sends a media player\'s lines in a fixed order, as OkHttp does, and no browser-only ones', () => {
    expect(panelRequestHeaders('panel.example:8080')).toEqual([
      ['Host', 'panel.example:8080'],
      ['User-Agent', PANEL_USER_AGENT],
      ['Accept', '*/*'],
      ['Accept-Encoding', 'gzip'],
      ['Connection', 'keep-alive']
    ])
  })

  it('keeps its own lines over a caller\'s and drops what only a browser sends', () => {
    const lines = panelRequestHeaders('panel.example', {
      'user-agent': 'node',
      Accept: 'application/json',
      'accept-language': '*',
      'sec-fetch-mode': 'cors',
      Referer: 'https://example.org',
      'X-Range-Probe': '1'
    })
    expect(lines.filter(([name]) => name.toLowerCase() === 'user-agent')).toEqual([['User-Agent', PANEL_USER_AGENT]])
    expect(lines.find(([name]) => name === 'Accept')).toEqual(['Accept', '*/*'])
    expect(lines.map(([name]) => name.toLowerCase())).not.toEqual(expect.arrayContaining(['accept-language']))
    expect(lines.some(([name]) => /^sec-|^referer$/i.test(name))).toBe(false)
    expect(lines.at(-1)).toEqual(['X-Range-Probe', '1'])
  })

  it('names the app to ffmpeg only for a stream read over HTTP', () => {
    expect(streamInputArgs('http://panel.example:8080/live/u/p/1.ts')).toEqual(['-user_agent', PANEL_USER_AGENT])
    expect(streamInputArgs('/tmp/local.mkv')).toEqual([])
  })
})
