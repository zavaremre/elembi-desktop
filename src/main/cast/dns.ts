/**
 * Just enough of DNS to find Chromecasts with multicast DNS: one PTR question out, and the PTR, SRV, TXT
 * and A records of the answers read back. A full resolver would be a dependency for four record types.
 */

export const CAST_SERVICE = '_googlecast._tcp.local'

const TYPE_A = 1
const TYPE_PTR = 12
const TYPE_TXT = 16
const TYPE_SRV = 33
const CLASS_IN = 1
/** Asks responders to answer the sender directly rather than the whole group (RFC 6762 §5.4). */
const UNICAST_RESPONSE = 0x8000
const HEADER_BYTES = 12
/** Compression pointers may chain; more hops than this is a loop in a hostile packet. */
const MAX_POINTER_HOPS = 32

/** One Chromecast (or speaker group) as its answer names it. */
export interface CastAnswer {
  /** The service instance, unique on the network. */
  instance: string
  /** The name the owner gave it in the Home app ("Salon TV"). */
  name: string | null
  /** The device's own id, stable across addresses. */
  id: string | null
  model: string | null
  /** The address from the A record, when the answer carried one. */
  address: string | null
  port: number | null
}

export function encodeQuery(name: string): Buffer {
  const labels = name.split('.').filter(Boolean)
  const question = Buffer.concat([
    ...labels.map((label) => {
      const bytes = Buffer.from(label, 'utf8')
      return Buffer.concat([Buffer.from([bytes.length]), bytes])
    }),
    Buffer.from([0])
  ])
  const header = Buffer.alloc(HEADER_BYTES)
  header.writeUInt16BE(1, 4)
  const tail = Buffer.alloc(4)
  tail.writeUInt16BE(TYPE_PTR, 0)
  tail.writeUInt16BE(CLASS_IN | UNICAST_RESPONSE, 2)
  return Buffer.concat([header, question, tail])
}

/** Reads a possibly compressed name; `next` is where the record goes on after it. */
function readName(packet: Buffer, start: number): { name: string; next: number } {
  const labels: string[] = []
  let offset = start
  let next = -1
  for (let hops = 0; hops <= MAX_POINTER_HOPS; ) {
    const length = packet.readUInt8(offset)
    if (length === 0) return { name: labels.join('.'), next: next === -1 ? offset + 1 : next }
    if ((length & 0xc0) === 0xc0) {
      if (next === -1) next = offset + 2
      offset = packet.readUInt16BE(offset) & 0x3fff
      hops++
      continue
    }
    if (offset + 1 + length > packet.length) throw new RangeError('label past the packet')
    labels.push(packet.toString('utf8', offset + 1, offset + 1 + length))
    offset += 1 + length
  }
  throw new RangeError('name pointer loop')
}

function readTxt(data: Buffer): Map<string, string> {
  const entries = new Map<string, string>()
  for (let offset = 0; offset < data.length; ) {
    const length = data.readUInt8(offset)
    const entry = data.toString('utf8', offset + 1, Math.min(data.length, offset + 1 + length))
    const equals = entry.indexOf('=')
    if (equals > 0) entries.set(entry.slice(0, equals).toLowerCase(), entry.slice(equals + 1))
    offset += 1 + length
  }
  return entries
}

const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

/** The Chromecasts a reply describes. A malformed packet describes none. */
export function readCastAnswers(packet: Buffer): CastAnswer[] {
  try {
    const questions = packet.readUInt16BE(4)
    const records = packet.readUInt16BE(6) + packet.readUInt16BE(8) + packet.readUInt16BE(10)
    let offset = HEADER_BYTES
    for (let i = 0; i < questions; i++) offset = readName(packet, offset).next + 4

    /* Keyed lowercase, as DNS names compare; the value keeps the name as the device wrote it. */
    const instances = new Map<string, string>()
    const srv = new Map<string, { port: number; target: string }>()
    const txt = new Map<string, Map<string, string>>()
    const hosts = new Map<string, string>()

    for (let i = 0; i < records; i++) {
      const { name, next } = readName(packet, offset)
      const type = packet.readUInt16BE(next)
      const length = packet.readUInt16BE(next + 8)
      const data = next + 10
      if (data + length > packet.length) throw new RangeError('record past the packet')
      if (type === TYPE_PTR && same(name, CAST_SERVICE)) {
        const instance = readName(packet, data).name
        instances.set(instance.toLowerCase(), instance)
      }
      else if (type === TYPE_SRV) srv.set(name.toLowerCase(), { port: packet.readUInt16BE(data + 4), target: readName(packet, data + 6).name })
      else if (type === TYPE_TXT) txt.set(name.toLowerCase(), readTxt(packet.subarray(data, data + length)))
      else if (type === TYPE_A && length === 4) hosts.set(name.toLowerCase(), [...packet.subarray(data, data + 4)].join('.'))
      offset = data + length
    }

    /* A reply may carry the SRV and TXT without repeating the PTR that named them. */
    for (const name of [...srv.keys(), ...txt.keys()]) {
      if (name.endsWith(`.${CAST_SERVICE}`) && !instances.has(name)) instances.set(name, name)
    }

    return [...instances].map(([key, instance]) => {
      const service = srv.get(key)
      const fields = txt.get(key)
      return {
        instance,
        name: fields?.get('fn') ?? null,
        id: fields?.get('id') ?? null,
        model: fields?.get('md') ?? null,
        address: service ? (hosts.get(service.target.toLowerCase()) ?? null) : null,
        port: service?.port ?? null
      }
    })
  } catch {
    return []
  }
}
