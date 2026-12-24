// Bundled into a lab page by `npm run liveappvideo` (scripts/liveappvideo.mjs):
// the page's live encoder (src/lib/liveStream.ts) started with the Mac app's
// picture door (`appVideo`, lib/liveAppVideo.ts, PLAN 13-native-9c), against
// a made transport and a made door that keep every call. Under the Metal plate
// the page's canvas is empty, so on that path the page must make no picture
// of its own: it asks the app for one, sends its sound, and lays its captions
// and the stand-by card over the app's frames as pictures and strengths. The
// same start without the door is the control, and must send video packets.
import { LiveEncoder, liveConsolePlan, type LivePacket, type LiveTransport, type LiveTransportState } from '../src/lib/liveStream.ts';
import type { LiveAppOverlay, LiveAppVideoDoor, LiveAppVideoSpec } from '../src/lib/liveAppVideo.ts';
import { showSongCaption, clearSongCaption } from '../src/lib/songCaption.ts';
import { setStandby } from '../src/lib/liveStandby.ts';
import { installLiveConsole, liveShowState, startLive, stopLive } from '../src/lib/liveShow.ts';
import { macDrawsPlate, PLATE_TAKEN_BACK } from '../src/lib/macApp.ts';

const W = 640, H = 360;

/** One call on the made door or transport, on the page's clock (ms after `start` was asked). */
type Call =
  | { at: number; what: 'start'; outputs: string[] }
  | { at: number; what: 'config'; output: string | null; video: boolean; audio: boolean }
  | { at: number; what: 'packet'; kind: string; output: string | null; bytes: number; key: boolean }
  | { at: number; what: 'stop' }
  | { at: number; what: 'video'; spec: LiveAppVideoSpec }
  | { at: number; what: 'videoStop' }
  | { at: number; what: 'overlay'; layer: string; output: string; alpha: number; image: null | Picture };

/**
 * What a picture handed to the door holds, so a blank or black one cannot pass for
 * a caption or the stand-by card: its share of pixels that are drawn (alpha over
 * half), and the mean and spread of its luma (0-255, Rec. 709 weights, over drawn
 * pixels only).
 */
interface Picture { bytes: number; type: string; width: number; height: number; drawn: number; luma: number; spread: number }

let calls: Call[] = [];
let t0 = 0;
let encoder: LiveEncoder | null = null;
let stream: MediaStream | null = null;
/** What the made app answers to `video`: true, or why not. */
let answer: unknown = true;
/**
 * How the made app says no: 'resolve' answers the words, as a door that returns
 * them would; 'reject' throws them, as the real one does (bridge.js's `video`
 * rejects when LiveHost replies with an error).
 */
let refuseBy: 'resolve' | 'reject' = 'resolve';
/** Pictures decoded after the run, in the order the door took them: decoding in the door would hold the encoder's clock. */
const pending: Promise<void>[] = [];

const at = () => performance.now() - t0;

const transport: LiveTransport = {
  start: async (req) => { calls.push({ at: at(), what: 'start', outputs: req.outputs.map((o) => o.id) }); return { ok: true, state: null }; },
  config: async (cfg) => { calls.push({ at: at(), what: 'config', output: cfg.output ?? null, video: !!cfg.video, audio: !!cfg.audio }); return true; },
  packet: (p: LivePacket) => { calls.push({ at: at(), what: 'packet', kind: p.kind, output: p.output ?? null, bytes: p.data.length, key: !!p.key }); },
  stop: async () => { calls.push({ at: at(), what: 'stop' }); return null; },
  // The app's counts, as LiveHost's `state` merges them: the page's state must show these as its outputs' frames.
  state: async (): Promise<LiveTransportState | null> => ({ appVideo: { outputs: [{ id: 'landscape', encoded: 4242, keys: 21, bytes: 1, behind: 7, repeats: 3, failed: 0, unwritten: 0 }] } } as unknown as LiveTransportState),
};

const kind = (b: Uint8Array) => (b[0] === 0x89 && b[1] === 0x50 ? 'png' : b[0] === 0xff && b[1] === 0xd8 ? 'jpeg' : 'other');

function look(b: ImageBitmap): Omit<Picture, 'bytes' | 'type'> {
  const c = new OffscreenCanvas(b.width, b.height);
  const g = c.getContext('2d')!;
  g.drawImage(b, 0, 0);
  const px = g.getImageData(0, 0, b.width, b.height).data;
  let n = 0, sum = 0, sq = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    const y = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    n++; sum += y; sq += y * y;
  }
  const mean = n ? sum / n : 0;
  return { width: b.width, height: b.height, drawn: n / (b.width * b.height), luma: mean, spread: n ? Math.sqrt(Math.max(0, sq / n - mean * mean)) : 0 };
}

const door: LiveAppVideoDoor = {
  video: async (spec) => {
    calls.push({ at: at(), what: 'video', spec: JSON.parse(JSON.stringify(spec)) });
    if (answer !== true && refuseBy === 'reject') throw new Error(String(answer));
    return answer;
  },
  videoStop: async () => { calls.push({ at: at(), what: 'videoStop' }); return true; },
  overlay: (o: LiveAppOverlay) => {
    const c: Call = { at: at(), what: 'overlay', layer: o.layer, output: o.output, alpha: o.alpha, image: null };
    calls.push(c);
    if (o.image) {
      const bytes = o.image.slice();
      const type = kind(bytes);
      pending.push(createImageBitmap(new Blob([bytes])).then((b) => { c.image = { bytes: bytes.length, type, ...look(b) }; b.close(); })
        .catch(() => { c.image = { bytes: bytes.length, type, width: 0, height: 0, drawn: 0, luma: 0, spread: 0 }; }));
    }
    return true;
  },
};

const api = {
  async setup(): Promise<void> {
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    document.body.appendChild(canvas);
    // A canvas left empty, as the page's is under the Metal plate.
    const ac = new AudioContext();
    await ac.resume();
    const dest = ac.createMediaStreamDestination();
    const tone = ac.createOscillator(); tone.frequency.value = 220;
    const g = ac.createGain(); g.gain.value = 0.05;
    tone.connect(g).connect(dest); tone.start();
    stream = dest.stream;
    (window as unknown as { __canvas: HTMLCanvasElement }).__canvas = canvas;
  },
  /** Start one landscape and one portrait output, with the door (`app`) or without it (the control). */
  async start(app: boolean, says: unknown = true, by: 'resolve' | 'reject' = 'resolve'): Promise<{ ok: boolean; error: string | null }> {
    const canvas = (window as unknown as { __canvas: HTMLCanvasElement }).__canvas;
    calls = []; answer = says; refuseBy = by;
    const plan = liveConsolePlan({
      destinations: [{ name: 'a', url: 'rtmp://x/live', key: 'a' }, { name: 'b', url: 'rtmp://x/live', key: 'b', orientation: 'portrait' }],
      width: W, height: H, portrait: { width: H, height: W }, videoBitrate: 1500000,
    });
    t0 = performance.now();
    encoder = new LiveEncoder({ canvas, audio: stream, transport, outputs: plan.outputs, destinations: plan.destinations, fps: 30, audioBitrate: 96000, frames: 'plate', ...(app ? { appVideo: door } : {}) });
    try { await encoder.start(); return { ok: true, error: null }; } catch (e) { return { ok: false, error: String((e as Error)?.message ?? e) }; }
  },
  // Each returns the page's clock when it was done, so the check can hold a taking-off
  // to the moment it was asked for, not to the stop's clean-up (which zeroes every layer).
  caption: () => { showSongCaption({ title: 'Check Song', artist: 'The Check' }); return at(); },
  uncaption: () => { clearSongCaption(); return at(); },
  standby: (on: boolean) => { setStandby(on); return at(); },
  /**
   * The take-back while the stream is still starting (13-native-9c-3): the
   * encoder is asked to hand the picture to the page before its start has
   * resolved, as when the app's helper dies in the second the stream opens.
   * It must hold the ask and run it once the stream is live, not drop it.
   */
  async startThenBack(): Promise<{ ok: boolean; error: string | null; backAt: number }> {
    const canvas = (window as unknown as { __canvas: HTMLCanvasElement }).__canvas;
    calls = []; answer = true; refuseBy = 'resolve';
    const plan = liveConsolePlan({ destinations: [{ name: 'a', url: 'rtmp://x/live', key: 'a' }], width: W, height: H, videoBitrate: 1500000 });
    t0 = performance.now();
    encoder = new LiveEncoder({ canvas, audio: stream, transport, outputs: plan.outputs, destinations: plan.destinations, fps: 30, audioBitrate: 96000, frames: 'plate', appVideo: door });
    const started = encoder.start();
    const backAt = at();
    void encoder.pictureToPage();
    try { await started; return { ok: true, error: null, backAt }; } catch (e) { return { ok: false, error: String((e as Error)?.message ?? e), backAt }; }
  },
  /**
   * The whole live console as the page runs it (lib/liveShow.ts), under a made
   * Mac app: the bridge's `live` is the made transport and door above, and
   * `__cgMacEngine` is set, so the page believes the Metal plate draws (13-native-6c).
   * Only the last part of the run uses it: once the plate is taken back, it
   * stays the page's for the page's life, as in the app.
   */
  showSetup(): void {
    const canvas = (window as unknown as { __canvas: HTMLCanvasElement }).__canvas;
    const w = window as unknown as Record<string, unknown>;
    w.__cgMacEngine = {};
    w.__CHROMAGLASS_NATIVE__ = { live: { ...transport, ...door, onEvent: () => () => {}, keys: { set: async () => true, list: async () => [], remove: async () => true } } };
    installLiveConsole({ canvas: () => canvas, audio: () => stream, allowed: () => true });
  },
  async showStart(source: 'plate' | 'stack'): Promise<{ ok: boolean; error: string | null; shown: string | null }> {
    calls = []; answer = true; refuseBy = 'resolve';
    t0 = performance.now();
    try {
      await startLive({ destinations: [{ name: 'a', url: 'rtmp://x/live', key: 'a' }, { name: 'b', url: 'rtmp://x/live', key: 'b', orientation: 'portrait' }], width: W, height: H, portrait: { width: H, height: W }, videoBitrate: 1500000, fps: 30, source });
      return { ok: true, error: null, shown: liveShowState().error ?? null };
    } catch (e) { return { ok: false, error: String((e as Error)?.message ?? e), shown: liveShowState().error ?? null }; }
  },
  /**
   * The app takes its Metal plate back (ShowWindow.takePlateBack fires this on the
   * page's window). Stamped before the event goes: its listeners run inside the
   * dispatch, so the app is told to stop before a stamp taken after it.
   */
  takeBack(): number { const t = at(); window.dispatchEvent(new Event(PLATE_TAKEN_BACK, { cancelable: true })); return t; },
  metal: () => macDrawsPlate(),
  showState: async () => (window as unknown as { __cgLive: { state(): Promise<unknown> } }).__cgLive.state(),
  showStop: async () => stopLive(),
  state: async () => encoder ? encoder.refresh() : null,
  async stop(): Promise<unknown> { return encoder ? encoder.stop() : null; },
  now: () => at(),
  async calls(): Promise<Call[]> { await Promise.all(pending); return calls; },
};

(window as unknown as { appVideoLab: typeof api }).appVideoLab = api;
(window as unknown as { labReady: boolean }).labReady = true;
