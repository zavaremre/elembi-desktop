import { describe, expect, it } from 'vitest'
import { manualCredentials, parseXtreamUrl } from './xtreamUrl'

describe('parseXtreamUrl', () => {
  it('reads the credentials of a get.php link', () => {
    expect(parseXtreamUrl('http://host:8080/get.php?username=u&password=p&type=m3u_plus&output=ts')).toEqual({
      host: 'http://host:8080',
      user: 'u',
      pass: 'p',
      output: 'ts'
    })
  })

  it('reads them out of a stream address', () => {
    expect(parseXtreamUrl('http://host:8080/live/u%40x/p/1234.ts')).toEqual({ host: 'http://host:8080', user: 'u@x', pass: 'p' })
  })

  it('keeps a password that has an equals sign', () => {
    expect(parseXtreamUrl('http://host/get.php?username=u&password=a%3Db')?.pass).toBe('a=b')
  })

  it('gives the server alone when the link carries no credentials', () => {
    expect(parseXtreamUrl('host:8080')).toEqual({ host: 'http://host:8080', user: '', pass: '' })
  })

  it('rejects an empty field', () => {
    expect(parseXtreamUrl('   ')).toBeNull()
  })
})

describe('manualCredentials', () => {
  it('adds the scheme a typed server leaves out', () => {
    expect(manualCredentials('127.0.0.1:8787', 'demo', 'demo')).toEqual({ host: 'http://127.0.0.1:8787', user: 'demo', pass: 'demo' })
  })

  it('keeps https and drops a pasted path', () => {
    expect(manualCredentials('https://panel.example:443/get.php?x=1', 'u', 'p')?.host).toBe('https://panel.example')
  })

  it('trims the user name but not the password', () => {
    expect(manualCredentials('host', '  u ', ' p ')).toEqual({ host: 'http://host', user: 'u', pass: ' p ' })
  })

  it('is null while a field is missing', () => {
    expect(manualCredentials('', 'u', 'p')).toBeNull()
    expect(manualCredentials('host', ' ', 'p')).toBeNull()
    expect(manualCredentials('host', 'u', '')).toBeNull()
  })
})
