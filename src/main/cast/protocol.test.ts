import { describe, expect, it } from 'vitest'
import { CAST_SERVICE, encodeQuery, readCastAnswers } from './dns'
import { decodeMessage, encodeMessage, FrameReader } from './castMessage'
import { didl, readClock, readDescription, readSearchReply, readTransportState, soapEnvelope } from './upnp'

/** A DNS name in wire form, uncompressed. */
const name = (value: string): Buffer =>
  Buffer.concat([...value.split('.').map((label) => Buffer.concat([Buffer.from([label.length]), Buffer.from(label)])), Buffer.from([0])])

function record(owner: Buffer, type: number, data: Buffer): Buffer {
  const fixed = Buffer.alloc(10)
  fixed.writeUInt16BE(type, 0)
  fixed.writeUInt16BE(1, 2)
  fixed.writeUInt32BE(120, 4)
  fixed.writeUInt16BE(data.length, 8)
  return Buffer.concat([owner, fixed, data])
}

describe('the mDNS question', () => {
  it('asks for the Cast service by PTR, answered to the sender', () => {
    const packet = encodeQuery(CAST_SERVICE)
    expect(packet.readUInt16BE(4)).toBe(1)
    expect(packet.subarray(12, 12 + name(CAST_SERVICE).length)).toEqual(name(CAST_SERVICE))
    expect(packet.readUInt16BE(packet.length - 4)).toBe(12)
    expect(packet.readUInt16BE(packet.length - 2)).toBe(0x8001)
  })
})

describe('an mDNS reply', () => {
  const instance = `Chromecast-abc.${CAST_SERVICE}`
  const header = Buffer.alloc(12)
  header.writeUInt16BE(0x8400, 2)
  header.writeUInt16BE(1, 6)
  header.writeUInt16BE(3, 10)
  /* The SRV target and the PTR's instance both point back at earlier names, as real replies do. */
  const ptr = record(name(CAST_SERVICE), 12, name(instance))
  const srvData = Buffer.concat([Buffer.from([0, 0, 0, 0, 0x1f, 0x49]), name('abc.local')])
  const txtEntries = ['id=4f2a', 'md=Chromecast', 'fn=Salon TV'].map((entry) => Buffer.concat([Buffer.from([entry.length]), Buffer.from(entry)]))
  const packet = Buffer.concat([
    header,
    ptr,
    record(name(instance), 33, srvData),
    record(name(instance), 16, Buffer.concat(txtEntries)),
    record(name('abc.local'), 1, Buffer.from([192, 168, 1, 40]))
  ])

  it('names the device, its address and port', () => {
    expect(readCastAnswers(packet)).toEqual([
      { instance, name: 'Salon TV', id: '4f2a', model: 'Chromecast', address: '192.168.1.40', port: 8009 }
    ])
  })

  it('follows a compressed name', () => {
    const compressed = Buffer.concat([header.subarray(0, 6), Buffer.from([0, 1, 0, 0, 0, 0])])
    const owner = name(CAST_SERVICE)
    /* The answer's data is the label "Chromecast-abc" and a pointer to the owner name at offset 12. */
    const data = Buffer.concat([Buffer.from([14]), Buffer.from('Chromecast-abc'), Buffer.from([0xc0, 12])])
    const reply = Buffer.concat([compressed, record(owner, 12, data)])
    expect(readCastAnswers(reply).map((answer) => answer.instance)).toEqual([instance])
  })

  it('reads nothing out of a broken or looping packet', () => {
    expect(readCastAnswers(packet.subarray(0, 40))).toEqual([])
    const loop = Buffer.concat([header.subarray(0, 6), Buffer.from([0, 1, 0, 0, 0, 0]), Buffer.from([0xc0, 12])])
    expect(readCastAnswers(loop)).toEqual([])
  })
})

describe('a Cast message', () => {
  const message = {
    source: 'sender-0',
    destination: 'receiver-0',
    namespace: 'urn:x-cast:com.google.cast.tp.connection',
    payload: JSON.stringify({ type: 'CONNECT', title: 'Şampiyonlar Ligi' })
  }

  it('reads back what was written', () => {
    const frame = encodeMessage(message)
    expect(frame.readUInt32BE(0)).toBe(frame.length - 4)
    expect(decodeMessage(frame.subarray(4))).toEqual(message)
  })

  it('is cut out of chunks that do not line up with it', () => {
    const frames = Buffer.concat([encodeMessage(message), encodeMessage({ ...message, payload: '{}' })])
    const reader = new FrameReader()
    expect(reader.push(frames.subarray(0, 7))).toEqual([])
    expect(reader.push(frames.subarray(7, frames.length - 3))).toEqual([message])
    expect(reader.push(frames.subarray(frames.length - 3))).toEqual([{ ...message, payload: '{}' }])
  })

  it('refuses a frame longer than the receiver ever sends', () => {
    const huge = Buffer.alloc(4)
    huge.writeUInt32BE(10 * 1024 * 1024)
    expect(() => new FrameReader().push(huge)).toThrow()
  })
})

describe('a DLNA renderer', () => {
  it('is found where the search reply says', () => {
    expect(readSearchReply('HTTP/1.1 200 OK\r\nCACHE-CONTROL: max-age=1800\r\nLocation: http://192.168.1.50:9197/dmr\r\n\r\n')).toBe(
      'http://192.168.1.50:9197/dmr'
    )
    expect(readSearchReply('NOTIFY * HTTP/1.1\r\nLOCATION: http://x\r\n')).toBeNull()
  })

  it('is described by its name and its AVTransport control address', () => {
    const xml = `<?xml version="1.0"?><root><device><friendlyName>[TV] Samsung &amp; Co</friendlyName><UDN>uuid:1</UDN>
      <serviceList>
        <service><serviceType>urn:schemas-upnp-org:service:RenderingControl:1</serviceType><controlURL>/rc</controlURL></service>
        <service><serviceType>urn:schemas-upnp-org:service:AVTransport:1</serviceType><controlURL>upnp/control/AVTransport1</controlURL></service>
      </serviceList></device></root>`
    expect(readDescription(xml, 'http://192.168.1.50:9197/dmr')).toEqual({
      name: '[TV] Samsung & Co',
      id: 'uuid:1',
      controlUrl: 'http://192.168.1.50:9197/upnp/control/AVTransport1'
    })
    expect(readDescription('<root><friendlyName>Speaker</friendlyName></root>', 'http://192.168.1.51/')).toBeNull()
  })

  it('gets calls with escaped values', () => {
    const body = soapEnvelope('SetAVTransportURI', { CurrentURI: 'http://a/b?x=1&y=2', CurrentURIMetaData: didl('Tom & Jerry', 'http://a/b') })
    expect(body).toContain('<InstanceID>0</InstanceID>')
    expect(body).toContain('<CurrentURI>http://a/b?x=1&amp;y=2</CurrentURI>')
    expect(body).toContain('&lt;dc:title&gt;Tom &amp;amp; Jerry&lt;/dc:title&gt;')
  })

  it('reports its state and position', () => {
    expect(readTransportState('<CurrentTransportState>PAUSED_PLAYBACK</CurrentTransportState>')).toBe('paused')
    expect(readClock('1:02:03')).toBe(3723)
    expect(readClock('NOT_IMPLEMENTED')).toBeNull()
  })
})
