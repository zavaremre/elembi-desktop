import { AV_TRANSPORT, didl, readPosition, readTransportState, soapEnvelope, type TransportState } from './upnp'

/** A TV answers within a second; one that takes this long is off or gone. */
const SOAP_TIMEOUT_MS = 8000
/** An AVTransport reply is a few hundred bytes. */
const REPLY_LIMIT = 64 * 1024

async function call(controlUrl: string, action: string, args: Record<string, string | number> = {}): Promise<string> {
  const response = await fetch(controlUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml; charset="utf-8"', SOAPAction: `"${AV_TRANSPORT}#${action}"` },
    body: soapEnvelope(action, args),
    signal: AbortSignal.timeout(SOAP_TIMEOUT_MS)
  })
  const text = await response.text()
  if (!response.ok) throw new Error(`${action} ${response.status}`)
  return text.slice(0, REPLY_LIMIT)
}

/** A DLNA TV's AVTransport, told to play a stream on this computer. */
export const dlna = {
  async load(controlUrl: string, url: string, title: string): Promise<void> {
    /* Some TVs refuse a new URI while something plays; a stop first is harmless on the rest. */
    await call(controlUrl, 'Stop').catch(() => undefined)
    await call(controlUrl, 'SetAVTransportURI', { CurrentURI: url, CurrentURIMetaData: didl(title, url) })
    await call(controlUrl, 'Play', { Speed: 1 })
  },
  play: (controlUrl: string): Promise<string> => call(controlUrl, 'Play', { Speed: 1 }),
  pause: (controlUrl: string): Promise<string> => call(controlUrl, 'Pause'),
  stop: (controlUrl: string): Promise<string> => call(controlUrl, 'Stop'),
  async state(controlUrl: string): Promise<{ state: TransportState | null; position: number | null }> {
    const [info, position] = await Promise.all([call(controlUrl, 'GetTransportInfo'), call(controlUrl, 'GetPositionInfo').catch(() => '')])
    return { state: readTransportState(info), position: readPosition(position) }
  }
}
