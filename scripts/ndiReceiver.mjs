/**
 * An NDI® receiver for the checks only (PLAN.md 13.3), never packed.
 *
 * NDI® is a registered trademark of Vizrt NDI AB (https://ndi.video/).
 *
 * What a VJ app does when it picks "ChromaGlass" from its list: find the
 * source on the network, connect, and take frames. A check that only counted
 * our own sends would pass with a sender nobody can see (a wrong name, a
 * group nobody listens to, frames NDI refused); this is the other end, so
 * `npm run ndiout` and the Mac's desktop line judge what arrives. It binds
 * the find and receive halves of the same libndi the app loads
 * (desktop/libndi.js), declared the same way, from the SDK's published API.
 */
import { loadNdi } from '../desktop/libndi.js';


/** NDIlib_frame_type_video, _none, _error (Processing.NDI.structs.h). */
const FRAME_VIDEO = 1;
const FRAME_ERROR = 4;

/**
 * An NDI source is named "<HOST> (ChromaGlass)", and the host is the machine's
 * own name (on the owner's Mac, the Mac's name). The repository is public and a
 * check's output lands in CI logs and PR text, so the host part is never
 * printed, and neither is the source's address on the network.
 */
export const masked = (n) => String(n ?? '').replace(/^.*\(/, '<host> (');

export function openNdiReceiver({ libPath, extraIps = null } = {}) {
  const loaded = loadNdi({ env: { CHROMAGLASS_LIBNDI: libPath ?? process.env.CHROMAGLASS_LIBNDI }, resourcesPath: null });
  if (!loaded.ok) return { ok: false, error: loaded.error, tried: loaded.tried };
  const koffi = loaded.lib.koffi;
  const so = koffi.load(loaded.path);
  const { Source, VideoFrame } = loaded.lib.types;
  const FindCreate = koffi.struct('NDIlib_find_create_t', { show_local_sources: 'bool', p_groups: 'const char *', p_extra_ips: 'const char *' });
  const RecvCreate = koffi.struct('NDIlib_recv_create_v3_t', {
    source_to_connect_to: Source,
    color_format: 'int',
    bandwidth: 'int',
    allow_video_fields: 'bool',
    p_ndi_recv_name: 'const char *',
  });
  const fn = {
    findCreate: so.func('void *NDIlib_find_create_v2(const NDIlib_find_create_t *p)'),
    findDestroy: so.func('void NDIlib_find_destroy(void *inst)'),
    findWait: so.func('bool NDIlib_find_wait_for_sources(void *inst, uint32_t timeout_ms)'),
    findSources: so.func('const NDIlib_source_t *NDIlib_find_get_current_sources(void *inst, _Out_ uint32_t *count)'),
    recvCreate: so.func('void *NDIlib_recv_create_v3(const NDIlib_recv_create_v3_t *p)'),
    recvDestroy: so.func('void NDIlib_recv_destroy(void *inst)'),
    recvCapture: so.func('int NDIlib_recv_capture_v3(void *inst, _Out_ NDIlib_video_frame_v2_t *v, void *a, void *m, uint32_t timeout_ms)'),
    recvFree: so.func('void NDIlib_recv_free_video_v2(void *inst, const NDIlib_video_frame_v2_t *v)'),
  };
  loaded.lib.fn.initialize();
  const find = fn.findCreate({ show_local_sources: true, p_groups: null, p_extra_ips: extraIps });

  /** The names NDI sees now, waiting up to `ms` for the list to change. */
  const sources = (ms = 0) => {
    if (ms) fn.findWait(find, ms);
    const count = [0];
    const p = fn.findSources(find, count);
    if (!p || !count[0]) return [];
    return koffi.decode(p, koffi.array(Source, count[0]));
  };

  return {
    ok: true,
    path: loaded.path,
    sources,
    /**
     * Waits until a source whose name ends "(name)" is seen, or with `exact`
     * one named exactly `name` (the sender's own full name, so another
     * ChromaGlass on the network is never taken for it); null after `ms`.
     */
    async waitFor(name, ms = 10000, { exact = false } = {}) {
      const until = Date.now() + ms;
      while (Date.now() < until) {
        const hit = sources(250).find((s) => (exact ? s.p_ndi_name === name : s.p_ndi_name.endsWith(`(${name})`)));
        if (hit) return hit;
        await new Promise((r) => setTimeout(r, 50));
      }
      return null;
    },
    /**
     * Connects to `source` and calls `onFrame({width, height, fourcc, stride,
     * pixel(x, y), ms})` for every frame for `ms` milliseconds. The pixel read
     * is BGRA order (the color_format asked for), the way a VJ app gets it.
     */
    async take(source, ms, onFrame) {
      // color_format 0 = BGRX_BGRA, bandwidth 100 = highest (the full frame).
      const recv = fn.recvCreate({ source_to_connect_to: source, color_format: 0, bandwidth: 100, allow_video_fields: false, p_ndi_recv_name: 'chromaglass check' });
      if (!recv) throw new Error('NDIlib_recv_create_v3 gave nothing back');
      const until = Date.now() + ms;
      let frames = 0;
      try {
        while (Date.now() < until) {
          const v = {};
          // On koffi's worker thread: a capture waits up to 100 ms, and on this
          // thread that wait would stall the sender beside it in the same check.
          const kind = await new Promise((res, rej) => fn.recvCapture.async(recv, v, null, null, 100, (err, k) => (err ? rej(err) : res(k))));
          if (kind === FRAME_ERROR) throw new Error('the receiver lost the source');
          if (kind !== FRAME_VIDEO) { await new Promise((r) => setImmediate(r)); continue; }
          frames += 1;
          const stride = v.line_stride_in_bytes;
          const bytes = koffi.decode(v.p_data, koffi.array('uint8_t', stride * v.yres));
          const fourcc = String.fromCharCode(v.FourCC & 255, (v.FourCC >> 8) & 255, (v.FourCC >> 16) & 255, (v.FourCC >>> 24) & 255);
          onFrame?.({ width: v.xres, height: v.yres, fourcc, stride, rate: [v.frame_rate_N, v.frame_rate_D], pixel: (x, y) => Array.from(bytes.subarray(y * stride + x * 4, y * stride + x * 4 + 4)), ms: Date.now() });
          fn.recvFree(recv, v);
          await new Promise((r) => setImmediate(r));
        }
      } finally {
        fn.recvDestroy(recv);
      }
      return frames;
    },
    close() { fn.findDestroy(find); },
  };
}
