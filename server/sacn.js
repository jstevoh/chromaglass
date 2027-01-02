/**
 * ANSI E1.31-2018 (sACN — Streaming ACN) DMX-over-IP encoder & decoder (PLAN 63-5).
 *
 * Pure Node Buffer implementation with zero dependencies. Produces standard
 * 126-byte E1.31 headers (Root Layer + Framing Layer + DMP Layer + 0x00 DMX
 * start code) followed by 1..512 channel bytes, targeting either a unicast IPv4
 * node or the standard sACN IPv4 multicast address `239.255.<hi>.<lo>` on UDP
 * port 5568.
 */

import { randomBytes } from 'node:crypto';

export const SACN_PORT = 5568;
export const SACN_UNIVERSE_MIN = 1;
export const SACN_UNIVERSE_MAX = 63999;
export const SACN_DEFAULT_PRIORITY = 100;
export const SACN_HEADER_SIZE = 126;
/** The Stream_Terminated bit of the framing layer's options byte. */
export const SACN_STREAM_TERMINATED = 0x40;

/** Standard ANSI E1.17 ACN Packet Identifier ("ASC-E1.17\0\0\0", 12 bytes). */
const ACN_PID = Buffer.from([
  0x41, 0x53, 0x43, 0x2d, 0x45, 0x31, 0x2e, 0x31, 0x37, 0x00, 0x00, 0x00,
]);
const VECTOR_ROOT_E131_DATA = 0x00000004;
const VECTOR_E131_DATA_PACKET = 0x00000002;
const VECTOR_DMP_SET_PROPERTY = 0x02;
const DEFAULT_CID = randomBytes(16);

/**
 * Clamp/map a universe number onto valid sACN range `1..63999`.
 * Art-Net uses 0-based universes (`0..32767`) whereas sACN starts at 1, so
 * universe `0` maps cleanly to sACN universe `1`.
 *
 * `shift` is `sacnShift()` of every universe the rig sends, and is what keeps a
 * rig's universes apart (the review of the week of 2026-12-27, finding B7).
 * Without it a rig patched on universes 0 and 1 (every template and the rig
 * editor count from 0, as Art-Net does) sent both frames to sACN universe 1,
 * thirty of each a second, and the fixtures there flickered between two looks
 * while the second universe's stayed dark.
 */
export function sacnUniverse(u, shift = 0) {
  const n = typeof u === 'number' ? u : Number(u);
  if (!Number.isFinite(n)) return SACN_UNIVERSE_MIN;
  return Math.max(SACN_UNIVERSE_MIN, Math.min(SACN_UNIVERSE_MAX, Math.round(n) + (shift ? 1 : 0)));
}

/**
 * Whether a rig's universes are counted from zero, so that all of them move up
 * by one on the way to sACN (0 and 1 become 1 and 2). A rig that never names
 * universe 0 is taken to be numbered the sACN way already and goes out as
 * written: a person who typed 3 for the node's universe 3 still reaches it.
 */
export function sacnShift(universes) {
  for (const u of universes) if (Number(u) < SACN_UNIVERSE_MIN) return 1;
  return 0;
}

/** Standard ANSI E1.31 IPv4 multicast destination for a 1-based sACN universe (`239.255.hi.lo`). */
export function sacnMulticastAddress(universe) {
  const u = sacnUniverse(universe);
  return `239.255.${(u >> 8) & 0xff}.${u & 0xff}`;
}

/**
 * Encode one ANSI E1.31-2018 Data Packet carrying up to 512 DMX512-A slots.
 *
 * `data` is channel 1 upward (0..512 bytes); start code `0x00` is prepended
 * automatically per DMX512-A / E1.31 DMP Layer.
 */
export function encodeSacnDmx({
  universe = 1,
  sequence = 0,
  data = new Uint8Array(512),
  cid = DEFAULT_CID,
  sourceName = 'ChromaGlass',
  priority = SACN_DEFAULT_PRIORITY,
  startCode = 0,
  terminated = false,
} = {}) {
  const u = sacnUniverse(universe);
  const slotCount = Math.max(0, Math.min(512, data?.length ?? 0));
  const totalLen = SACN_HEADER_SIZE + slotCount;
  const out = Buffer.alloc(totalLen);

  // ── Root Layer (38 bytes, offset 0..37) ────────────────────────────
  out.writeUInt16BE(0x0010, 0);                              // Preamble Size
  out.writeUInt16BE(0x0000, 2);                              // Post-amble Size
  ACN_PID.copy(out, 4);                                      // ACN Packet Identifier (12 B)
  out.writeUInt16BE(0x7000 | (totalLen - 16), 16);           // Flags (0x7) & Length
  out.writeUInt32BE(VECTOR_ROOT_E131_DATA, 18);              // Vector
  const cidBuf = Buffer.isBuffer(cid) && cid.length === 16 ? cid : DEFAULT_CID;
  cidBuf.copy(out, 22, 0, 16);                               // Sender CID (16 B)

  // ── E1.31 Framing Layer (77 bytes, offset 38..114) ─────────────────
  out.writeUInt16BE(0x7000 | (totalLen - 38), 38);           // Flags & Length
  out.writeUInt32BE(VECTOR_E131_DATA_PACKET, 40);            // Vector
  const nameBuf = Buffer.from(String(sourceName ?? 'ChromaGlass'), 'utf8');
  nameBuf.copy(out, 44, 0, Math.min(63, nameBuf.length));    // Source Name (64 B, NUL-terminated)
  const prio = Math.max(0, Math.min(200, Math.round(Number.isFinite(priority) ? priority : SACN_DEFAULT_PRIORITY)));
  out.writeUInt8(prio, 108);                                 // Priority (0..200)
  out.writeUInt16BE(0x0000, 109);                            // Synchronization Address (0 = none)
  out.writeUInt8(sequence & 0xff, 111);                      // Sequence Number
  // Options. Bit 6 is Stream_Terminated (E1.31 6.2.6): a source that stops sends three
  // packets with it set, and a receiver drops the source at once instead of holding its
  // last look for the 2.5 s it waits on a source that only went quiet.
  out.writeUInt8(terminated ? SACN_STREAM_TERMINATED : 0x00, 112);
  out.writeUInt16BE(u, 113);                                 // Universe (1..63999)

  // ── DMP Layer (11 bytes + slotCount, offset 115..125+slotCount) ────
  out.writeUInt16BE(0x7000 | (11 + slotCount), 115);         // Flags & Length
  out.writeUInt8(VECTOR_DMP_SET_PROPERTY, 117);              // Vector
  out.writeUInt8(0xa1, 118);                                 // Address & Data Type
  out.writeUInt16BE(0x0000, 119);                            // First Property Address
  out.writeUInt16BE(0x0001, 121);                            // Address Increment
  out.writeUInt16BE(1 + slotCount, 123);                     // Property Value Count (start code + slots)
  out.writeUInt8(startCode & 0xff, 125);                     // DMX512-A Start Code (0x00)
  for (let i = 0; i < slotCount; i++) out.writeUInt8(data[i] & 0xff, 126 + i);
  return out;
}

/** Decode an ANSI E1.31 Data Packet, or return null for any non-sACN / malformed buffer. */
export function decodeSacnDmx(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < SACN_HEADER_SIZE) return null;
  if (buf.readUInt16BE(0) !== 0x0010 || buf.readUInt16BE(2) !== 0x0000) return null;
  if (!buf.subarray(4, 16).equals(ACN_PID)) return null;
  if (buf.readUInt32BE(18) !== VECTOR_ROOT_E131_DATA) return null;
  if (buf.readUInt32BE(40) !== VECTOR_E131_DATA_PACKET) return null;
  if (buf.readUInt8(117) !== VECTOR_DMP_SET_PROPERTY || buf.readUInt8(118) !== 0xa1) return null;
  const valueCount = buf.readUInt16BE(123);
  if (valueCount < 1 || valueCount > 513 || buf.length < SACN_HEADER_SIZE + (valueCount - 1)) return null;
  const slotCount = valueCount - 1;
  const rawName = buf.subarray(44, 108);
  const nul = rawName.indexOf(0);
  const sourceName = rawName.subarray(0, nul >= 0 ? nul : rawName.length).toString('utf8');
  return {
    universe: buf.readUInt16BE(113),
    sequence: buf.readUInt8(111),
    terminated: (buf.readUInt8(112) & SACN_STREAM_TERMINATED) !== 0,
    priority: buf.readUInt8(108),
    sourceName,
    startCode: buf.readUInt8(125),
    data: buf.subarray(126, 126 + slotCount),
  };
}
