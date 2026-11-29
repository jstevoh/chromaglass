/**
 * NDI®'s own library, found and bound (PLAN.md 13.3, NDI out).
 *
 * NDI® is a registered trademark of Vizrt NDI AB (https://ndi.video/).
 *
 * What NDI is, for a show: the plate as a video source on the venue's network,
 * which Resolume, VDMX, OBS, vMix, TouchDesigner, a capture card's software or
 * a second laptop pick from a list, with no cable and no capture of a window.
 * The owner (2026-11-29): "lets get the NDI output built and put into Pro".
 *
 * How it is reached. NDI is a closed C library, libndi, given away in NDI's
 * free SDK (the owner accepted its licence on 2026-11-29 so the app can carry
 * it). We do not compile anything against it: the few functions a sender needs
 * are declared here from the published API and called through koffi, a
 * Node-API FFI that ships prebuilt for every platform, so the build on
 * GitHub's Mac runner needs no Xcode step and the same file loads a stand-in
 * library in CI (scripts/ndiout.mjs) and the real one on the Mac. Why not a
 * native add-on, as Syphon's PR has: an add-on is an Objective-C++ build per
 * Electron version, and Syphon needs one because it publishes a GPU texture
 * through a framework; NDI takes bytes in memory, which an FFI hands over as
 * well as any add-on would.
 *
 * Where libndi is looked for, first found wins:
 *
 *   1. `CHROMAGLASS_LIBNDI`, a path (the checks: the stand-in, or the SDK's
 *      own copy);
 *   2. inside the app, `Contents/Resources/ndi/libndi.dylib`, where the
 *      build puts the SDK's copy (desktop/fetch-ndi.mjs). NDI's manual asks
 *      for exactly this ("include the NDI DLLs as part of your own application
 *      and keep them in your application folders ... do not install your NDI
 *      DLLs into the system path"), and a copy inside the bundle is signed
 *      with the app, so the hardened runtime's library validation (kept on:
 *      resources/entitlements.mac.plist) accepts it;
 *   3. `NDI_RUNTIME_DIR_V6`, the runtime's folder where one is set (Windows,
 *      and anyone who sets it on a Mac);
 *   4. `/usr/local/lib/libndi.dylib`, where NDI Tools puts the runtime on a
 *      Mac (the manual: "the redistributable on MacOS is installed within
 *      /usr/local/lib"); from the repo (`npm run app`) only in practice, since
 *      a signed app refuses a library signed by another team.
 *
 * Nothing here runs in the show's process: libndi is loaded in its own
 * utility process (desktop/ndiHelper.js), so a fault in a closed library ends
 * that process, which the main process sees and says, and never the show.
 */
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);

/** NDI's FourCC: four letters, the first in the low byte (NDI_LIB_FOURCC). */
export const fourcc = (s) => (s.charCodeAt(0) | (s.charCodeAt(1) << 8) | (s.charCodeAt(2) << 16) | (s.charCodeAt(3) << 24)) >>> 0;

/** The 8-bit layouts a canvas's frame comes in, which NDI takes as they are (it compresses them itself). */
export const FOURCCS = { BGRA: fourcc('BGRA'), BGRX: fourcc('BGRX'), RGBA: fourcc('RGBA'), RGBX: fourcc('RGBX') };

/** NDIlib_frame_format_type_progressive. */
const PROGRESSIVE = 1;
/** NDIlib_send_timecode_synthesize: NDI stamps the frame itself. */
const SYNTHESIZE = 9223372036854775807n;

/** The library's file name on this platform. */
export function libndiName(platform = process.platform) {
  if (platform === 'darwin') return 'libndi.dylib';
  if (platform === 'win32') return 'Processing.NDI.Lib.x64.dll';
  return 'libndi.so.6';
}

/** Every place libndi is looked for, in order, each with where it came from. */
export function libndiCandidates({ env = process.env, resourcesPath = process.resourcesPath, platform = process.platform } = {}) {
  const name = libndiName(platform);
  const out = [];
  if (env.CHROMAGLASS_LIBNDI) out.push({ path: env.CHROMAGLASS_LIBNDI, from: 'CHROMAGLASS_LIBNDI' });
  if (resourcesPath) out.push({ path: join(resourcesPath, 'ndi', name), from: 'app' });
  if (env.NDI_RUNTIME_DIR_V6) out.push({ path: join(env.NDI_RUNTIME_DIR_V6, name), from: 'NDI_RUNTIME_DIR_V6' });
  if (platform === 'darwin') out.push({ path: '/usr/local/lib/libndi.dylib', from: 'NDI Tools' });
  return out;
}

/**
 * Load libndi and declare what a sender calls. Returns `{ ok: true, lib }` or
 * `{ ok: false, error, tried }`: a Mac without the library is told so in words,
 * never thrown at.
 */
export function loadNdi(opts = {}) {
  let koffi;
  try { koffi = require('koffi'); } catch (e) { return { ok: false, error: `koffi did not load: ${e.message}`, tried: [] }; }
  const tried = [];
  for (const c of libndiCandidates(opts)) {
    if (!existsSync(c.path)) { tried.push(`${c.from}: ${c.path} (not there)`); continue; }
    let so;
    try { so = koffi.load(c.path); } catch (e) { tried.push(`${c.from}: ${c.path} (${e.message})`); continue; }
    try {
      return { ok: true, lib: bind(koffi, so), path: c.path, from: c.from, tried };
    } catch (e) {
      tried.push(`${c.from}: ${c.path} (not a libndi: ${e.message})`);
    }
  }
  return { ok: false, error: 'NDI is not on this Mac', tried };
}

let types = null;
function declareTypes(koffi) {
  if (types) return types;
  // The structs as the SDK's headers lay them out (Processing.NDI.Send.h,
  // Processing.NDI.structs.h, v6.4). koffi pads them by the platform's C
  // rules, which is what the compiler that built libndi did.
  const SendCreate = koffi.struct('NDIlib_send_create_t', {
    p_ndi_name: 'const char *',
    p_groups: 'const char *',
    clock_video: 'bool',
    clock_audio: 'bool',
  });
  const VideoFrame = koffi.struct('NDIlib_video_frame_v2_t', {
    xres: 'int', yres: 'int',
    FourCC: 'uint32_t',
    frame_rate_N: 'int', frame_rate_D: 'int',
    picture_aspect_ratio: 'float',
    frame_format_type: 'int',
    timecode: 'int64_t',
    p_data: 'void *',
    line_stride_in_bytes: 'int',
    p_metadata: 'const char *',
    timestamp: 'int64_t',
  });
  const Source = koffi.struct('NDIlib_source_t', { p_ndi_name: 'const char *', p_url_address: 'const char *' });
  types = { SendCreate, VideoFrame, Source };
  return types;
}

function bind(koffi, so) {
  const t = declareTypes(koffi);
  const fn = {
    initialize: so.func('bool NDIlib_initialize(void)'),
    version: so.func('const char *NDIlib_version(void)'),
    sendCreate: so.func('void *NDIlib_send_create(const NDIlib_send_create_t *p)'),
    sendDestroy: so.func('void NDIlib_send_destroy(void *inst)'),
    sendVideo: so.func('void NDIlib_send_send_video_v2(void *inst, const NDIlib_video_frame_v2_t *f)'),
    sendVideoAsync: so.func('void NDIlib_send_send_video_async_v2(void *inst, const NDIlib_video_frame_v2_t *f)'),
    connections: so.func('int NDIlib_send_get_no_connections(void *inst, uint32_t timeout_ms)'),
    sourceName: so.func('const NDIlib_source_t *NDIlib_send_get_source_name(void *inst)'),
  };
  return {
    koffi,
    types: t,
    fn,
    /** NDI's own version line, e.g. "NDI SDK LINUX 13:31:00 Nov 17 2026 6.4.0.2". */
    version: () => { try { return fn.version(); } catch { return null; } },
    /** Builds the frame struct handed to the send calls. */
    frame: ({ width, height, fourccCode, fpsN, fpsD, data, stride }) => ({
      xres: width, yres: height, FourCC: fourccCode,
      frame_rate_N: fpsN, frame_rate_D: fpsD,
      picture_aspect_ratio: width / height,
      frame_format_type: PROGRESSIVE,
      timecode: SYNTHESIZE,
      p_data: data,
      line_stride_in_bytes: stride,
      p_metadata: null,
      timestamp: 0n,
    }),
    /** The sender's name and address as receivers see it. */
    source: (inst) => {
      try {
        const p = fn.sourceName(inst);
        return p ? koffi.decode(p, t.Source) : null;
      } catch { return null; }
    },
  };
}
