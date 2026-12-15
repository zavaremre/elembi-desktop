import { createSocket, type Socket } from 'node:dgram'
import { networkInterfaces } from 'node:os'
import { CAST_SERVICE, encodeQuery, readCastAnswers } from './dns'
import { readDescription, readSearchReply, searchRequest, SSDP_ADDRESS, SSDP_PORT, type Renderer } from './upnp'
import type { CastDevice } from '../../shared/types'

const MDNS_ADDRESS = '224.0.0.251'
const MDNS_PORT = 5353
const CHROMECAST_PORT = 8009
/** Long enough for a sleepy TV's second answer, short enough that the menu does not feel stuck. */
export const DISCOVERY_MS = 3000
/** The question is repeated once, as mDNS asks, for an answer lost to a busy Wi-Fi. */
const REPEAT_MS = 1000
const DESCRIPTION_TIMEOUT_MS = 2500
/** A renderer description is a few kilobytes; a reply larger than this is not one. */
const DESCRIPTION_LIMIT = 256 * 1024

/** A TV found, with what is needed to reach it again. */
export type FoundDevice = CastDevice &
  ({ protocol: 'chromecast'; address: string; port: number } | { protocol: 'dlna'; address: string; controlUrl: string })

/** The computer's IPv4 addresses on local networks, one per interface. */
export function lanAddresses(): { address: string; netmask: string }[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((entry) => entry !== undefined && entry.family === 'IPv4' && !entry.internal)
    .map((entry) => ({ address: entry!.address, netmask: entry!.netmask }))
}

/*
 * What a send fails with when the OS keeps the app off the local network: macOS answers EHOSTUNREACH until
 * the viewer allows Local Network access for the app.
 */
const DENIED = new Set(['EHOSTUNREACH', 'EPERM', 'EACCES'])

interface Sends {
  sent: number
  denied: number
}

/** Sends one datagram out of every local interface, since a multicast leaves by one only. */
function sendOnEvery(socket: Socket, packet: Buffer, port: number, group: string, sends: Sends): void {
  for (const { address } of lanAddresses()) {
    try {
      socket.setMulticastInterface(address)
      socket.send(packet, port, group, (error) => {
        if (!error) sends.sent++
        else if (DENIED.has((error as NodeJS.ErrnoException).code ?? '')) sends.denied++
      })
    } catch {
      /* An interface that went down since the list was read is simply skipped. */
    }
  }
}

/**
 * Collects replies to a multicast question for the discovery window, then closes the socket. Says whether
 * the OS refused every send, which is a setting to change rather than an empty network.
 */
function ask(packet: Buffer, port: number, group: string, onReply: (message: Buffer, from: string) => void): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createSocket({ type: 'udp4', reuseAddr: true })
    const timers: NodeJS.Timeout[] = []
    const sends: Sends = { sent: 0, denied: 0 }
    const finish = (): void => {
      timers.forEach(clearTimeout)
      try {
        socket.close()
      } catch {
        /* Already closed by an error. */
      }
      resolve(sends.sent === 0 && sends.denied > 0)
    }
    socket.on('message', (message, remote) => onReply(message, remote.address))
    /* No network, or the OS refused local network access: nothing to find, not a crash. */
    socket.on('error', finish)
    socket.bind(0, () => {
      socket.setMulticastTTL(2)
      sendOnEvery(socket, packet, port, group, sends)
      timers.push(setTimeout(() => sendOnEvery(socket, packet, port, group, sends), REPEAT_MS))
      timers.push(setTimeout(finish, DISCOVERY_MS))
    })
  })
}

async function findChromecasts(): Promise<{ found: FoundDevice[]; denied: boolean }> {
  const found = new Map<string, FoundDevice>()
  const denied = await ask(encodeQuery(CAST_SERVICE), MDNS_PORT, MDNS_ADDRESS, (message, from) => {
    for (const answer of readCastAnswers(message)) {
      const id = `cast:${answer.id ?? answer.instance}`
      found.set(id, {
        id,
        name: answer.name ?? answer.instance.split('.')[0],
        protocol: 'chromecast',
        model: answer.model,
        /* The reply's own sender is the device; an A record for another address is not trusted over it. */
        address: from,
        port: answer.port ?? CHROMECAST_PORT
      })
    }
  })
  return { found: [...found.values()], denied }
}

/** Reads a renderer's description, only from the address that answered the search. */
async function describe(location: string, from: string): Promise<Renderer | null> {
  let url: URL
  try {
    url = new URL(location)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' || url.hostname !== from) return null
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(DESCRIPTION_TIMEOUT_MS) })
    if (!response.ok) return null
    const xml = await response.text()
    if (xml.length > DESCRIPTION_LIMIT) return null
    const renderer = readDescription(xml, location)
    /* The SOAP calls go where the description says; a description pointing elsewhere is not followed. */
    return renderer && new URL(renderer.controlUrl).hostname === from ? renderer : null
  } catch {
    return null
  }
}

async function findRenderers(): Promise<{ found: FoundDevice[]; denied: boolean }> {
  const locations = new Map<string, string>()
  const denied = await ask(searchRequest(), SSDP_PORT, SSDP_ADDRESS, (message, from) => {
    const location = readSearchReply(message.toString('utf8'))
    if (location) locations.set(location, from)
  })
  const renderers = await Promise.all([...locations].map(async ([location, from]) => [from, await describe(location, from)] as const))
  const found = new Map<string, FoundDevice>()
  for (const [address, renderer] of renderers) {
    if (!renderer) continue
    const id = `dlna:${renderer.id}`
    found.set(id, { id, name: renderer.name, protocol: 'dlna', model: null, address, controlUrl: renderer.controlUrl })
  }
  return { found: [...found.values()], denied }
}

/**
 * The TVs on the local network. A Chromecast built into a TV often answers both searches; the Cast one is
 * kept, as it plays HLS and reports its position.
 */
export async function discoverDevices(): Promise<{ devices: FoundDevice[]; denied: boolean }> {
  const [casts, renderers] = await Promise.all([findChromecasts(), findRenderers()])
  const castAddresses = new Set(casts.found.map((device) => device.address))
  const devices = [...casts.found, ...renderers.found.filter((device) => !castAddresses.has(device.address))].sort((a, b) =>
    a.name.localeCompare(b.name, 'tr')
  )
  return { devices, denied: casts.denied && renderers.denied }
}
