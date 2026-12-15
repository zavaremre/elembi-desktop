/**
 * DLNA renderers (most smart TVs): found by an SSDP search, described by an XML file the TV serves, and
 * told what to play with SOAP calls to its AVTransport service. Only the text is built and read here;
 * the sockets and requests are in discover.ts and dlna.ts.
 */

export const SSDP_ADDRESS = '239.255.255.250'
export const SSDP_PORT = 1900
export const AV_TRANSPORT = 'urn:schemas-upnp-org:service:AVTransport:1'
const MEDIA_RENDERER = 'urn:schemas-upnp-org:device:MediaRenderer:1'
/** How long a renderer may wait before it answers, in seconds; it spreads the replies out. */
const SEARCH_WAIT_S = 2

/** What the stream is said to be: MPEG-TS, played as it arrives, no seeking by byte or time. */
export const TS_MIME = 'video/mpeg'
export const DLNA_FEATURES = 'DLNA.ORG_OP=00;DLNA.ORG_CI=1;DLNA.ORG_FLAGS=01700000000000000000000000000000'

export function searchRequest(): Buffer {
  return Buffer.from(
    [
      'M-SEARCH * HTTP/1.1',
      `HOST: ${SSDP_ADDRESS}:${SSDP_PORT}`,
      'MAN: "ssdp:discover"',
      `MX: ${SEARCH_WAIT_S}`,
      `ST: ${MEDIA_RENDERER}`,
      '',
      ''
    ].join('\r\n')
  )
}

/** Where a search reply says the renderer's description is, or null for anything but a 200 reply. */
export function readSearchReply(text: string): string | null {
  const [status, ...lines] = text.split(/\r?\n/)
  if (!/^HTTP\/1\.[01] 200\b/i.test(status ?? '')) return null
  for (const line of lines) {
    const colon = line.indexOf(':')
    if (colon > 0 && line.slice(0, colon).trim().toLowerCase() === 'location') return line.slice(colon + 1).trim() || null
  }
  return null
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

export function unescapeXml(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (whole, name: string) => {
    if (name[0] === '#') {
      const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10)
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : whole
    }
    return ENTITIES[name.toLowerCase()] ?? whole
  })
}

export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&${Object.entries(ENTITIES).find(([, c]) => c === char)?.[0]};`)
}

/** The text of the first element of that name, any namespace prefix allowed. */
function element(xml: string, name: string): string | null {
  const match = new RegExp(`<(?:\\w+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?${name}>`, 'i').exec(xml)
  return match ? unescapeXml(match[1].trim()) : null
}

export interface Renderer {
  name: string
  /** The device's own id (UDN), stable across addresses. */
  id: string
  /** Where AVTransport's SOAP calls go, already absolute. */
  controlUrl: string
}

/** A renderer description read, or null when it has no AVTransport to send a stream to. */
export function readDescription(xml: string, location: string): Renderer | null {
  const services = xml.match(/<(?:\w+:)?service\b[^>]*>[\s\S]*?<\/(?:\w+:)?service>/gi) ?? []
  const transport = services.find((service) => element(service, 'serviceType') === AV_TRANSPORT)
  const control = transport ? element(transport, 'controlURL') : null
  if (!control) return null
  try {
    const base = element(xml, 'URLBase') || location
    return {
      name: element(xml, 'friendlyName') || new URL(location).hostname,
      id: element(xml, 'UDN') || location,
      controlUrl: new URL(control, base).toString()
    }
  } catch {
    return null
  }
}

/** One SOAP call to AVTransport. Values are escaped here, so callers pass plain text. */
export function soapEnvelope(action: string, args: Record<string, string | number>): string {
  const body = Object.entries({ InstanceID: 0, ...args })
    .map(([name, value]) => `<${name}>${escapeXml(String(value))}</${name}>`)
    .join('')
  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">' +
    `<s:Body><u:${action} xmlns:u="${AV_TRANSPORT}">${body}</u:${action}></s:Body></s:Envelope>`
  )
}

/** The item a TV shows while it plays: the title and the one stream, as DIDL-Lite. */
export function didl(title: string, url: string): string {
  return (
    '<DIDL-Lite xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/" xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
    'xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/">' +
    `<item id="0" parentID="-1" restricted="1"><dc:title>${escapeXml(title)}</dc:title>` +
    '<upnp:class>object.item.videoItem</upnp:class>' +
    `<res protocolInfo="http-get:*:${TS_MIME}:${DLNA_FEATURES}">${escapeXml(url)}</res></item></DIDL-Lite>`
  )
}

/** "1:02:03" as seconds; null for the "NOT_IMPLEMENTED" some TVs answer. */
export function readClock(value: string | null): number | null {
  const match = /^(\d+):(\d{2}):(\d{2})(?:\.\d+)?$/.exec(value?.trim() ?? '')
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : null
}

export type TransportState = 'playing' | 'paused' | 'stopped' | 'buffering'

export function readTransportState(xml: string): TransportState | null {
  switch (element(xml, 'CurrentTransportState')) {
    case 'PLAYING':
      return 'playing'
    case 'PAUSED_PLAYBACK':
      return 'paused'
    case 'TRANSITIONING':
      return 'buffering'
    case 'STOPPED':
    case 'NO_MEDIA_PRESENT':
      return 'stopped'
    default:
      return null
  }
}

export const readPosition = (xml: string): number | null => readClock(element(xml, 'RelTime'))
