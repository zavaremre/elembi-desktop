/**
 * The Cast protocol's one message type (CastMessage in Google's cast_channel.proto), written and read by
 * hand: six fields do not justify a protobuf library. On the wire each message is a 4-byte big-endian
 * length and then the message.
 */

export interface CastMessage {
  source: string
  destination: string
  namespace: string
  /** Every namespace used here carries JSON text. */
  payload: string
}

const WIRE_VARINT = 0
const WIRE_64BIT = 1
const WIRE_LENGTH = 2
const WIRE_32BIT = 5

const FIELD_SOURCE = 2
const FIELD_DESTINATION = 3
const FIELD_NAMESPACE = 4
const FIELD_PAYLOAD_TYPE = 5
const FIELD_PAYLOAD_UTF8 = 6

const LENGTH_BYTES = 4
/** The receiver's own ceiling; a longer frame is a broken stream, not a message. */
export const MAX_MESSAGE_BYTES = 64 * 1024

function varint(value: number): Buffer {
  const bytes: number[] = []
  let rest = value
  while (rest > 0x7f) {
    bytes.push((rest & 0x7f) | 0x80)
    rest >>>= 7
  }
  bytes.push(rest)
  return Buffer.from(bytes)
}

const key = (field: number, wire: number): Buffer => varint((field << 3) | wire)

function text(field: number, value: string): Buffer {
  const bytes = Buffer.from(value, 'utf8')
  return Buffer.concat([key(field, WIRE_LENGTH), varint(bytes.length), bytes])
}

export function encodeMessage(message: CastMessage): Buffer {
  const body = Buffer.concat([
    /* protocol_version CASTV2_1_0, which is 0 */
    key(1, WIRE_VARINT),
    varint(0),
    text(FIELD_SOURCE, message.source),
    text(FIELD_DESTINATION, message.destination),
    text(FIELD_NAMESPACE, message.namespace),
    /* payload_type STRING */
    key(FIELD_PAYLOAD_TYPE, WIRE_VARINT),
    varint(0),
    text(FIELD_PAYLOAD_UTF8, message.payload)
  ])
  const length = Buffer.alloc(LENGTH_BYTES)
  length.writeUInt32BE(body.length)
  return Buffer.concat([length, body])
}

function readVarint(buffer: Buffer, start: number): { value: number; next: number } {
  let value = 0
  let shift = 0
  for (let offset = start; offset < buffer.length; offset++) {
    const byte = buffer[offset]
    value += (byte & 0x7f) * 2 ** shift
    if ((byte & 0x80) === 0) return { value, next: offset + 1 }
    shift += 7
    if (shift > 49) break
  }
  throw new RangeError('bad varint')
}

export function decodeMessage(body: Buffer): CastMessage {
  const message: CastMessage = { source: '', destination: '', namespace: '', payload: '' }
  for (let offset = 0; offset < body.length; ) {
    const tag = readVarint(body, offset)
    const field = tag.value >>> 3
    const wire = tag.value & 7
    offset = tag.next
    if (wire === WIRE_VARINT) offset = readVarint(body, offset).next
    else if (wire === WIRE_64BIT) offset += 8
    else if (wire === WIRE_32BIT) offset += 4
    else if (wire === WIRE_LENGTH) {
      const length = readVarint(body, offset)
      const end = length.next + length.value
      if (end > body.length) throw new RangeError('field past the message')
      const value = body.toString('utf8', length.next, end)
      if (field === FIELD_SOURCE) message.source = value
      else if (field === FIELD_DESTINATION) message.destination = value
      else if (field === FIELD_NAMESPACE) message.namespace = value
      else if (field === FIELD_PAYLOAD_UTF8) message.payload = value
      offset = end
    } else throw new RangeError(`unknown wire type ${wire}`)
  }
  return message
}

/** Cuts the socket's chunks back into messages, which TLS records do not line up with. */
export class FrameReader {
  private pending = Buffer.alloc(0)

  push(chunk: Buffer): CastMessage[] {
    this.pending = Buffer.concat([this.pending, chunk])
    const messages: CastMessage[] = []
    while (this.pending.length >= LENGTH_BYTES) {
      const length = this.pending.readUInt32BE(0)
      if (length > MAX_MESSAGE_BYTES) throw new RangeError('frame too long')
      if (this.pending.length < LENGTH_BYTES + length) break
      messages.push(decodeMessage(this.pending.subarray(LENGTH_BYTES, LENGTH_BYTES + length)))
      this.pending = this.pending.subarray(LENGTH_BYTES + length)
    }
    return messages
  }
}
