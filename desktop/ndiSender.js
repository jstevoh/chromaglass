/**
 * One NDI® sender: the plate's frames handed to libndi (PLAN.md 13.3).
 *
 * NDI® is a registered trademark of Vizrt NDI AB (https://ndi.video/).
 *
 * Runs in the NDI helper (desktop/ndiHelper.js), its own utility process, and
 * in plain node for the checks (scripts/ndiout.mjs). It is told frames as raw
 * 8-bit pixels and passes each to `NDIlib_send_send_video_v2`, which
 * compresses it (NDI's own SpeedHQ, on this process's thread) and puts it on
 * the network to every receiver that has picked "ChromaGlass".
 *
 * Why the synchronous send and not `send_video_async_v2`. The async call
 * returns at once and compresses on NDI's own thread, but the bytes it was
 * given must stay untouched until the next call; koffi hands a JavaScript
 * buffer's memory to C for the length of a call, and nothing promises the
 * buffer outlives it. The synchronous call has no such rule, and it already
 * runs off the show's process, on a thread with nothing else to do: blocking
 * it for the few milliseconds a compress takes is the design, not a cost.
 *
 * Why `clock_video` is off. With it on, NDI sleeps in the send to hold the
 * stated rate, which is right for a file played out and wrong for a live
 * plate, whose frames already come at the show's own pace: two clocks would
 * beat against each other and drop or double frames. The frame rate stated
 * on each frame is still the rate the page sends at, so a receiver that
 * genlocks knows what to expect.
 *
 * Frames arrive faster than they go out only when a compress is slower than
 * the plate; the helper keeps the newest and drops the rest (counted), so a
 * receiver sees the plate late by at most one frame rather than falling
 * further behind every second.
 */
import { FOURCCS } from './libndi.js';

export const NDI_SOURCE_NAME = 'ChromaGlass';

/**
 * `lib` from loadNdi(); returns the sender, or throws with a reason in words
 * (libndi refused to start, e.g. on a CPU it does not support).
 */
export function createNdiSender(lib, { name = NDI_SOURCE_NAME, groups = null } = {}) {
  if (!lib.fn.initialize()) throw new Error('NDI did not start on this machine (NDIlib_initialize said no: an unsupported CPU)');
  const inst = lib.fn.sendCreate({ p_ndi_name: name, p_groups: groups, clock_video: false, clock_audio: false });
  if (!inst) throw new Error('NDI could not make a sender (NDIlib_send_create gave nothing back)');
  const stats = { sent: 0, bytes: 0, lastMs: 0, sendMs: 0, width: 0, height: 0, fourcc: null };
  let open = true;
  /**
   * Why a frame will not be sent: 'closed', 'empty' (no pixels at all, which
   * is how a page's frame arrives when Electron drops its buffer in transit),
   * 'format' (not one of the four 8-bit RGB layouts), 'size' (no width, no
   * height, or rows narrower than the width), or 'short' (fewer bytes than
   * stride x height: handed to C, it would be read past its end).
   */
  function refusal(f) {
    if (!open) return 'closed';
    const d = f?.data;
    const isBuf = ArrayBuffer.isView(d) || Object.prototype.toString.call(d) === '[object ArrayBuffer]';
    if (!isBuf) return 'empty';
    const { width, height, stride = width * 4, format = 'BGRA' } = f;
    if (!FOURCCS[format]) return 'format';
    if (!(width > 0) || !(height > 0) || !(stride >= width * 4)) return 'size';
    if (d.byteLength < stride * height) return 'short';
    return null;
  }
  return {
    name,
    stats,
    /** The sender's full name and address as NDI announces it ("HOST (ChromaGlass)", "ip:port"). */
    source: () => (open ? lib.source(inst) : null),
    /** Why `send` would refuse this frame, in one word, or null: what the helper counts its drops by. */
    refusal,
    /**
     * One frame: `data` is the pixels (ArrayBuffer or a view), rows `stride`
     * bytes apart, `format` one of BGRA, BGRX, RGBA, RGBX, `fps` the rate the
     * page sends at. Returns false for a frame it will not send (closed, or
     * the bytes do not cover the size it claims: a short buffer handed to C
     * would be read past its end).
     */
    send(f) {
      if (refusal(f)) return false;
      const { data, width, height, stride = width * 4, format = 'BGRA', fps = 30 } = f;
      const fourccCode = FOURCCS[format];
      const bytes = ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data);
      const t0 = performance.now();
      // A whole-number rate as N/1 and 29.97 as 30000/1001, the way NDI writes rates.
      const fpsN = Math.abs(fps - 29.97) < 0.01 ? 30000 : Math.round(fps);
      const fpsD = Math.abs(fps - 29.97) < 0.01 ? 1001 : 1;
      lib.fn.sendVideo(inst, lib.frame({ width, height, fourccCode, fpsN, fpsD, data: bytes, stride }));
      const t1 = performance.now();
      stats.sent += 1; stats.bytes += stride * height; stats.lastMs = t1;
      stats.sendMs = stats.sendMs ? stats.sendMs * 0.9 + (t1 - t0) * 0.1 : t1 - t0;
      stats.width = width; stats.height = height; stats.fourcc = format;
      return true;
    },
    /** How many receivers are connected now (waits at most `timeoutMs` for a change). */
    connections(timeoutMs = 0) { return open ? lib.fn.connections(inst, timeoutMs) : 0; },
    close() {
      if (!open) return;
      open = false;
      lib.fn.sendDestroy(inst);
    },
  };
}
