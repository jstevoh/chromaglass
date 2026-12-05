/**
 * A recorded take's length, written into its WebM.
 *
 * What was reported (PLAN 13-native-5, the Air run of 2026-12-04): a take from
 * the Record button in the native Mac app played, lit, 136 frames of it, and yet
 * the page's `video.duration` and ffprobe's `format.duration` both read 0. The
 * same take from Chromium in a cloud session reads `N/A` in ffprobe, so it is not
 * the native app's: it is how MediaRecorder writes WebM. It writes as it goes,
 * for a stream that may never end, so it leaves out everything only known at the
 * end. The Segment and every Cluster have the "unknown" size (all ones), the Info
 * has a TimestampScale, a MuxingApp and a WritingApp and no Duration, and there
 * is no SeekHead and no Cues. A player that wants a length has none to read, and
 * an editor, YouTube's upload page or the app's own Last take all see a file of
 * no length (or, in a browser, Infinity until it has played to the end).
 *
 * The fix is the one players expect: a Duration element in the Info. Its value
 * is not the wall clock between Record and Stop, which is what the usual
 * snippet (the "fix-webm-duration" method) writes. It is the file's own clock:
 * every block's time, its cluster's Timestamp plus the block's 16-bit offset,
 * walked from the first byte to the last, and the take's end is the latest
 * track's last block plus that track's last frame gap (a Matroska Duration is
 * the end of the last frame, not its start; the last frame lasts the track's usual gap,
 * see `endTicks`). The wall clock is longer by the
 * time the encoder took to start and the time it held at the end, and on a
 * machine whose first frames take seconds (the reason useRecorder paints the
 * proxy three times at the start) the two differ by seconds. The wall clock is
 * only the answer when no block is found at all.
 *
 * Why walking the whole file is not a cost: a show's take can be an hour of a
 * Master-quality stream, gigabytes, so nothing here holds the take in one array.
 * The walk reads it in slices of `WALK_SLICE` bytes and only looks at the headers
 * (four to twelve bytes per block); each block's body is stepped over by its size.
 * Clusters of unknown size are entered rather than stepped over, which works
 * because no element that may sit inside a Cluster has an ID that could be taken
 * for one beside it. The new file is the rewritten head and a slice of the old
 * Blob after it, so the body is never copied either.
 *
 * Where the Duration goes: at the end of the Info, whose size grows by eleven
 * bytes (ID 0x4489, size 0x88, a big-endian 64-bit float in TimestampScale
 * units), and the Segment's size with it when it is known. That moves every
 * byte after the Info, which is safe only when nothing in the file points at a
 * byte position: so a file with a SeekHead or Cues and no Duration is left as it
 * was (none of the recorders this app runs on writes one). A file that already
 * has a Duration has it overwritten in place, at its own width, when it reads 0
 * or less, and is left alone otherwise: its writer knew.
 *
 * MP4 takes need none of this: Chromium's MediaRecorder MP4 carries its length
 * (3.015 s for a 3 s take, measured beside the WebM that read N/A), and
 * `npm run takeduration` holds that line too.
 */
import { WEBM_IDS as ID, vint } from './muxWebm.ts';

/** How much of the take one read of the walk takes. */
export const WALK_SLICE = 8 * 1024 * 1024;
/** How much of the start of the file holds the Info: Chromium's is in the first 60 bytes. */
export const HEAD_BYTES = 64 * 1024;

const BLOCK_GROUP = 0xa0;
const BLOCK = 0xa1;

interface Header { id: number; size: number | null; dataAt: number }

/** An element's ID and size at `p`, or null if the bytes end first (or the bytes are not EBML). */
export function readHeader(b: Uint8Array, p: number): Header | null {
  if (p >= b.length) return null;
  const first = b[p];
  const idLen = first >= 0x80 ? 1 : first >= 0x40 ? 2 : first >= 0x20 ? 3 : first >= 0x10 ? 4 : 0;
  if (idLen === 0 || p + idLen >= b.length) return null;
  let id = 0;
  for (let i = 0; i < idLen; i++) id = id * 256 + b[p + i];
  const s = p + idLen;
  const lead = b[s];
  let w = 1;
  while (w <= 8 && !(lead & (0x80 >> (w - 1)))) w++;
  if (w > 8 || s + w > b.length) return null;
  let value = lead & (0xff >> w);
  let allOnes = value === (0xff >> w);
  for (let i = 1; i < w; i++) { value = value * 256 + b[s + i]; if (b[s + i] !== 0xff) allOnes = false; }
  return { id, size: allOnes ? null : value, dataAt: s + w };
}

const readUint = (b: Uint8Array, p: number, n: number) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + b[p + i]; return v; };
function readFloat(b: Uint8Array, p: number, n: number): number {
  const v = new DataView(b.buffer, b.byteOffset + p, n);
  return n === 4 ? v.getFloat32(0) : n === 8 ? v.getFloat64(0) : NaN;
}

/** Where a WebM's head is, and what its Info already says. */
export interface WebmHead {
  /** The Segment's size field: where, how wide, and its value (null: unknown, as MediaRecorder writes it). */
  segmentSize: { at: number; width: number; value: number | null };
  /** The Info element: its start, its body's start, and its end (the first byte after it). */
  info: { start: number; dataAt: number; end: number };
  /** Nanoseconds a tick; 1,000,000 (ticks of 1 ms) unless the Info says otherwise. */
  scale: number;
  /** The Duration the Info has, if it has one: where its float is, its width and value. */
  duration: { at: number; width: number; value: number } | null;
  /** A SeekHead or Cues before the first Cluster: byte positions an inserted Duration would break. */
  positions: boolean;
}

/** Read the head of a WebM (its first `HEAD_BYTES` are enough), or null if it is not one or has no Info. */
export function readWebmHead(b: Uint8Array): WebmHead | null {
  const ebml = readHeader(b, 0);
  if (!ebml || ebml.id !== ID.EBML || ebml.size === null) return null;
  const seg = readHeader(b, ebml.dataAt + ebml.size);
  if (!seg || seg.id !== ID.Segment) return null;
  const sizeAt = ebml.dataAt + ebml.size + 4;
  const segmentSize = { at: sizeAt, width: seg.dataAt - sizeAt, value: seg.size };
  let positions = false;
  let info: WebmHead['info'] | null = null;
  let scale = 1_000_000;
  let duration: WebmHead['duration'] = null;
  for (let p = seg.dataAt; ;) {
    const h = readHeader(b, p);
    if (!h || h.id === ID.Cluster || h.size === null) break;
    if (h.id === ID.SeekHead || h.id === ID.Cues) positions = true;
    if (h.id === ID.Info) {
      if (h.dataAt + h.size > b.length) return null;
      info = { start: p, dataAt: h.dataAt, end: h.dataAt + h.size };
      for (let q = h.dataAt; q < info.end;) {
        const c = readHeader(b, q);
        if (!c || c.size === null) break;
        if (c.id === ID.TimestampScale) scale = readUint(b, c.dataAt, c.size) || scale;
        if (c.id === ID.Duration) duration = { at: c.dataAt, width: c.size, value: readFloat(b, c.dataAt, c.size) };
        q = c.dataAt + c.size;
      }
    }
    p = h.dataAt + h.size;
  }
  return info ? { segmentSize, info, scale, duration, positions } : null;
}

/** The walk met bytes it cannot read as EBML: the take is left as it came rather than given a wrong length. */
export class WebmWalkError extends Error {}

/** How many of a track's last frame gaps its usual gap is the median of. */
const GAPS_KEPT = 32;
const BLOCK_DURATION = 0x9b;

/**
 * The file's own clock: fed the take's bytes in order, in slices of any size,
 * it keeps each track's last block time and its usual frame gap.
 *
 * A walk that cannot read on throws (`WebmWalkError`) instead of stopping where
 * it is: a walk that stopped in the middle would still have an end, the end of
 * what it read, and a take given that length is shorter than the show it holds
 * (found by the review of this module: a stray byte in the second cluster made a
 * 3.003 s take read 2.013 s). So an unreadable header with bytes still to come,
 * or an element of unknown size that is not one the walk enters, ends the walk
 * with an error, and the caller keeps the take as it came.
 */
export class BlockClock {
  private rest: Uint8Array = new Uint8Array(0);
  private skip = 0;
  private cluster = 0;
  private lastTrack = -1;
  private readonly tracks = new Map<number, { last: number; gaps: number[]; lastDuration: number | null }>();
  /** Blocks read. */
  blocks = 0;
  /** A Cues element was met: positions an inserted Duration would break. */
  sawCues = false;

  feed(chunk: Uint8Array): void {
    let b = chunk;
    if (this.rest.length) { b = new Uint8Array(this.rest.length + chunk.length); b.set(this.rest); b.set(chunk, this.rest.length); }
    let p = 0;
    if (this.skip) { const s = Math.min(this.skip, b.length); p = s; this.skip -= s; }
    while (p < b.length) {
      const h = readHeader(b, p);
      // Twelve bytes hold any ID (4) and size (8): fewer may be a header cut by the slice, more is not EBML.
      if (!h) { if (b.length - p >= 12) throw new WebmWalkError(`no element at byte ${p} of this slice`); break; }
      // Entered, not stepped over: the Segment and a Cluster are usually of unknown size here.
      if (h.id === ID.Segment || h.id === ID.Cluster || h.id === BLOCK_GROUP) { p = h.dataAt; continue; }
      if (h.size === null) throw new WebmWalkError(`element 0x${h.id.toString(16)} of unknown size`);
      if (h.id === ID.Cues) this.sawCues = true;
      if (h.id === ID.Timestamp || h.id === ID.SimpleBlock || h.id === BLOCK || h.id === BLOCK_DURATION) {
        const need = h.id === ID.SimpleBlock || h.id === BLOCK ? Math.min(h.size, 11) : h.size;
        if (h.dataAt + need > b.length) break;
        if (h.id === ID.Timestamp) this.cluster = readUint(b, h.dataAt, h.size);
        else if (h.id === BLOCK_DURATION) { const k = this.tracks.get(this.lastTrack); if (k) k.lastDuration = readUint(b, h.dataAt, h.size); }
        else this.block(b, h.dataAt, h.size);
      }
      const end = h.dataAt + h.size;
      if (end > b.length) { this.skip = end - b.length; p = b.length; break; }
      p = end;
    }
    this.rest = b.slice(p);
  }

  /** After the last slice: a remainder longer than a header is bytes the walk could not read. */
  finish(): void {
    if (this.rest.length >= 12) throw new WebmWalkError(`${this.rest.length} bytes unread at the end`);
  }

  private block(b: Uint8Array, p: number, size: number): void {
    // The track number is an EBML variable-size number; then the time, a signed 16-bit offset from the cluster's.
    const lead = b[p];
    let w = 1;
    while (w <= 8 && !(lead & (0x80 >> (w - 1)))) w++;
    if (w > 8 || w + 2 > size) return;
    let track = lead & (0xff >> w);
    for (let i = 1; i < w; i++) track = track * 256 + b[p + i];
    const at = p + w;
    const rel = (b[at] << 24 >> 16) | b[at + 1]; // signed 16-bit
    const ts = this.cluster + rel;
    const k = this.tracks.get(track);
    if (!k) this.tracks.set(track, { last: ts, gaps: [], lastDuration: null });
    else if (ts > k.last) {
      k.gaps.push(ts - k.last);
      if (k.gaps.length > GAPS_KEPT) k.gaps.shift();
      k.last = ts;
      k.lastDuration = null;
    }
    this.lastTrack = track;
    this.blocks++;
  }

  /**
   * The end of the take in ticks, or null with no block: the latest track's last block plus
   * how long that frame lasts. A BlockGroup's BlockDuration says so when it is there. Else it is
   * the track's usual gap, the median of its last GAPS_KEPT, and not the gap just before it:
   * captureStream sends a frame only when the canvas is painted, so a plate that held still
   * (a covered window, a stalled frame) before its last frame would add the whole stall to
   * the take (the review's case: a second's stall made a 2.98 s take read 3.947 s).
   */
  endTicks(): number | null {
    let end: number | null = null;
    for (const k of this.tracks.values()) {
      const sorted = [...k.gaps].sort((x, y) => x - y);
      const usual = sorted.length ? sorted[sorted.length >> 1] : 0;
      end = Math.max(end ?? 0, k.last + (k.lastDuration ?? usual));
    }
    return end;
  }
}

/** A float64 Duration element: ID 0x4489, size 8, the value big-endian. */
function durationElement(ticks: number): Uint8Array {
  const out = new Uint8Array(11);
  out.set([0x44, 0x89, 0x88]);
  new DataView(out.buffer).setFloat64(3, ticks);
  return out;
}

/**
 * The file's first `head.info.end` bytes again, with the Duration in the Info, or
 * null when it cannot be written without breaking a byte position (or should not be:
 * the Info already has a length). The caller puts the rest of the old file after it.
 */
export function headWithDuration(b: Uint8Array, head: WebmHead, ticks: number, sawCues = false): Uint8Array | null {
  if (!(ticks > 0)) return null;
  if (head.duration) {
    if (head.duration.value > 0 || (head.duration.width !== 4 && head.duration.width !== 8)) return null;
    const out = b.slice(0, head.info.end);
    const v = new DataView(out.buffer, head.duration.at, head.duration.width);
    if (head.duration.width === 4) v.setFloat32(0, ticks); else v.setFloat64(0, ticks);
    return out;
  }
  if (head.positions || sawCues) return null;
  const add = durationElement(ticks);
  const body = b.subarray(head.info.dataAt, head.info.end);
  const infoId = b.subarray(head.info.start, head.info.start + 4);
  const oldInfoSizeWidth = head.info.dataAt - head.info.start - 4;
  const newInfoSize = body.length + add.length;
  const infoSize = vint(newInfoSize, newInfoSize < 2 ** (7 * oldInfoSizeWidth) - 1 ? oldInfoSizeWidth : undefined);
  const grow = infoSize.length + newInfoSize - (head.info.end - head.info.start - 4);
  const s = head.segmentSize;
  let segSize: ArrayLike<number> = b.subarray(s.at, s.at + s.width);
  if (s.value !== null) {
    const v = s.value + grow;
    segSize = vint(v, v < 2 ** (7 * s.width) - 1 ? s.width : 8);
  }
  const parts: ArrayLike<number>[] = [
    b.subarray(0, s.at), segSize, b.subarray(s.at + s.width, head.info.start), infoId, infoSize, body, add,
  ];
  const out = new Uint8Array(parts.reduce((n, x) => n + x.length, 0));
  let o = 0;
  for (const x of parts) { out.set(x, o); o += x.length; }
  return out;
}

/** What `withTakeDuration` did. */
export interface TakeDuration {
  /** The take, with its Duration when one was written (else the same Blob). */
  blob: Blob;
  /** The take's length in seconds, from its blocks (or the wall clock when it had none). */
  seconds: number;
  /** `measured`: written from the blocks; `clock`: written from the wall clock; `kept`: the file already had one;
   *  `left`: not WebM, a file whose byte positions a Duration would break, or one the walk could not read
   *  to its end (`WebmWalkError`), so it is as it was. */
  how: 'measured' | 'clock' | 'kept' | 'left';
}

/** Write a take's length into its WebM: see the top of this file. `wallSeconds` is Record to Stop. */
export async function withTakeDuration(blob: Blob, wallSeconds: number): Promise<TakeDuration> {
  const left: TakeDuration = { blob, seconds: wallSeconds, how: 'left' };
  if (!/webm/i.test(blob.type)) return left;
  const headBytes = new Uint8Array(await blob.slice(0, HEAD_BYTES).arrayBuffer());
  const head = readWebmHead(headBytes);
  if (!head || head.info.end > headBytes.length) return left;
  if (head.duration && head.duration.value > 0) return { blob, seconds: head.duration.value * head.scale / 1e9, how: 'kept' };
  const clock = new BlockClock();
  try {
    for (let at = 0; at < blob.size; at += WALK_SLICE) {
      clock.feed(new Uint8Array(await blob.slice(at, Math.min(blob.size, at + WALK_SLICE)).arrayBuffer()));
    }
    clock.finish();
  } catch (e) {
    if (e instanceof WebmWalkError) return left;
    throw e;
  }
  const measured = clock.endTicks();
  const ticks = measured ?? wallSeconds * 1e9 / head.scale;
  const newHead = headWithDuration(headBytes, head, ticks, clock.sawCues);
  if (!newHead) return left;
  return {
    blob: new Blob([newHead as BlobPart, blob.slice(head.info.end)], { type: blob.type }),
    seconds: ticks * head.scale / 1e9,
    how: measured !== null ? 'measured' : 'clock',
  };
}
