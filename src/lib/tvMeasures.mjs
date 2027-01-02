// The one thing the phone sends the TV while music plays: eight bytes, thirty times a
// second. No sound is in them and none can be made from them.
//
//   0 version (1)   1 count, 0..255 round and round   2..5 level bass mid treble, 0..255
//   6 how hard the last hit was, 0..255               7 how many hits so far, round and round
//
// They go on a channel that drops what is late instead of waiting for it, so a hit can't
// be a message of its own: one lost packet would be one missed drum. Every packet
// carries the last hit and its number, and the TV presses when the number has moved.
export const VERSION = 1, BYTES = 8, PER_SECOND = 30;
const byte = (v) => Math.max(0, Math.min(255, Math.round((+v || 0) * 255)));

export class Sender {
  count = 0; hits = 0; hard = 0; pending = 0;
  /** Every measure the ear makes goes in, so that no hit falls between two packets. */
  hear(m) { this.now = m; if (m.hit > 0) { if (!this.pending) this.hits = (this.hits + 1) & 255; this.pending = Math.max(this.pending, m.hit); this.hard = this.pending; } }
  packet() {
    const m = this.now ?? {}, p = Uint8Array.of(VERSION, this.count, byte(m.level), byte(m.bass), byte(m.mid), byte(m.treble), byte(this.hard), this.hits);
    this.count = (this.count + 1) & 255; this.pending = 0;
    return p;
  }
}

export class Receiver {
  /** The measures in a packet, or null for one that is old, not ours or broken. */
  open(p) {
    if (!(p?.length === BYTES) || p[0] !== VERSION) return null;
    // Older than the newest seen (within half a turn of the count): it came late.
    if (this.count !== undefined && ((p[1] - this.count) & 255) > 127) return null;
    const first = this.count === undefined, hit = !first && p[7] !== this.hits;
    if (this.count === p[1] && !first) return null;
    this.count = p[1]; this.hits = p[7];
    return { level: p[2] / 255, bass: p[3] / 255, mid: p[4] / 255, treble: p[5] / 255, hit: hit ? p[6] / 255 : 0 };
  }
}
