// Bundled into a page by scripts/lab.mjs for `npm run videoloop` (PLAN 59-19):
// the feedback loop on its own, with a drawn picture for a plate, so what a
// trip does can be read against what the camera's settings say it does.
import { VideoLoop, type LoopSettings } from '../src/gpu/videoLoop';
import { WebGPUPostChain, PICTURE_FORMAT } from '../src/gpu/post';
import { VIDEO_LOOKS } from '../src/presetsVideo';

const F = 'rgba8unorm' as const;
let device: GPUDevice | null = null;
/** What the GPU refused. Thrown inside the event's own handler, a refused pass left every line green. */
const refused: string[] = [];
async function settle(d: GPUDevice): Promise<void> {
  await d.queue.onSubmittedWorkDone();
  await new Promise((r) => setTimeout(r, 0));
  if (refused.length) throw new Error(`the GPU refused: ${refused.splice(0).join(' | ').slice(0, 400)}`);
}

/**
 * How far apart the last frames are, for the flicker lines: the change of a
 * pixel between two frames `j` apart, as the channel of it that changed most
 * (255ths), its mean over the wall for `j` from 1 to `reach`, and the same for
 * each block of 20 pixels. Measured here: fourteen frames of three channels are
 * more than the page hands back in one answer.
 */
function apartOf(frames: Uint8Array[], w: number, h: number, reach: number): { wall: number[]; blocks: number[][] } {
  const B = 20, bw = Math.ceil(w / B), size = new Float64Array(bw * Math.ceil(h / B));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) size[Math.floor(y / B) * bw + Math.floor(x / B)]++;
  const wall: number[] = [], blocks: number[][] = [];
  for (let j = 1; j <= reach && j < frames.length; j++) {
    const sum = new Float64Array(size.length), pairs = frames.length - j;
    for (let i = j; i < frames.length; i++) {
      const a = frames[i], b = frames[i - j];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const at = (y * w + x) * 4;
        sum[Math.floor(y / B) * bw + Math.floor(x / B)] += Math.max(Math.abs(a[at] - b[at]), Math.abs(a[at + 1] - b[at + 1]), Math.abs(a[at + 2] - b[at + 2]));
      }
    }
    blocks.push(Array.from(sum, (v, k) => v / pairs / size[k]));
    wall.push(sum.reduce((t, v) => t + v, 0) / pairs / (w * h));
  }
  return { wall, blocks };
}

/** A disc on the plate: centre and radius in frame heights from the middle, its colour, and the seconds it is lit from and to. */
type Disc = { x: number; y: number; r: number; rgb: [number, number, number]; from?: number; to?: number };

async function gpu(): Promise<GPUDevice> {
  if (!device) {
    device = await (await navigator.gpu.requestAdapter())!.requestDevice();
    device.onuncapturederror = (e) => { refused.push(e.error.message); };
  }
  return device;
}

const api = {
  /**
   * Run a loop for `seconds` at `fps` over the discs and return the last picture.
   * `twice` draws the same moment again into a cleared picture, and then one a
   * step later; `physical` hands the plate over as light; `resize` changes the
   * canvas to another size at a second (everything after is in that size);
   * `peek` returns the picture at an earlier second as well; `tail` keeps that
   * many of the last frames and returns how far apart they are (`apartOf`),
   * looking `reach` frames on.
   */
  async run(s: LoopSettings, discs: Disc[], seconds: number, fps: number, w = 320, h = 180,
    { twice = false, physical = false, resize, peek, tail = 0, reach = 10 }: { twice?: boolean; physical?: boolean; resize?: { at: number; w: number; h: number }; peek?: number; tail?: number; reach?: number } = {}) {
    const d = await gpu();
    const tex = () => d.createTexture({ size: [w, h], format: F, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST });
    let live = tex(), out = tex();
    const loop = new VideoLoop(d, F);
    let row = Math.ceil(w * 4 / 256) * 256;
    let buf = d.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const read = async () => {
      const e = d.createCommandEncoder();
      e.copyTextureToBuffer({ texture: out }, { buffer: buf, bytesPerRow: row }, [w, h]);
      d.queue.submit([e.finish()]);
      await buf.mapAsync(GPUMapMode.READ);
      const all = new Uint8Array(buf.getMappedRange()), px: number[] = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w * 4; x++) px.push(all[y * row + x]);
      buf.unmap();
      return px;
    };
    const draw = (t: number) => {
      const e = d.createCommandEncoder(), ok = loop.draw(e, live, out, s, t, physical);
      d.queue.submit([e.finish()]);
      return ok;
    };
    const n = Math.round(seconds * fps);
    let was = '', early: number[] | null = null;
    const last: Uint8Array[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / fps, lit = discs.filter((o) => t >= (o.from ?? 0) - 1e-6 && t < (o.to ?? Infinity) - 1e-6), now = lit.map((o) => discs.indexOf(o)).join();
      if (resize && w !== resize.w && t >= resize.at - 1e-6) {
        await settle(d);
        live.destroy(); out.destroy(); buf.destroy();
        w = resize.w; h = resize.h; row = Math.ceil(w * 4 / 256) * 256;
        live = tex(); out = tex(); buf = d.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        was = 'resized';
      }
      if (now !== was || i === 0) {
        was = now;
        const px = new Uint8Array(w * h * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const at = (y * w + x) * 4;
          px[at + 3] = 255;
          for (const o of lit) if (Math.hypot((x + 0.5 - w / 2) / h - o.x, (y + 0.5 - h / 2) / h - o.y) < o.r) for (let c = 0; c < 3; c++) px[at + c] = o.rgb[c];
        }
        d.queue.writeTexture({ texture: live }, px, { bytesPerRow: w * 4 }, [w, h]);
      }
      let ok = draw(t);
      for (let k = 0; !ok && k < 400; k++) { await new Promise((r) => setTimeout(r, 25)); ok = draw(t); }
      if (!ok) throw new Error('videoloop: the pipelines never came');
      if (peek !== undefined && !early && t >= peek - 1e-6) early = await read();
      if (i > n - tail) last.push(Uint8Array.from(await read()));
      if (i % 16 === 15) await d.queue.onSubmittedWorkDone();
    }
    const px = await read(), steps = loop.stepsTaken;
    let again: number[] | null = null, stepsAgain = steps, stepsLater = steps;
    if (twice) {
      const e = d.createCommandEncoder();
      e.beginRenderPass({ colorAttachments: [{ view: out.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 1, b: 0, a: 1 } }] }).end();
      d.queue.submit([e.finish()]);
      if (!draw(n / fps)) throw new Error('videoloop: the same moment was not drawn again');
      again = await read(); stepsAgain = loop.stepsTaken;
      draw((n + 1) / fps); stepsLater = loop.stepsTaken;
    }
    await settle(d);
    const res = { px, early, far: tail ? apartOf(last, w, h, reach) : null, again, steps, stepsAgain, stepsLater };
    loop.dispose(); live.destroy(); out.destroy(); buf.destroy();
    return res;
  },
  /**
   * A video look's own loop dials, off the look list. A line about a look
   * has to read the look as it ships: the maze look's camera was retuned once
   * (59-19h), and a copy of its dials written into the check would have gone
   * on passing for the camera it no longer has. Every dial the look's lines
   * turn on must be there as a number: the check lays a look over a loop that
   * does nothing, so one lost on the way would be read as a camera that is
   * still, which makes a better maze than the look's own. A line that asks
   * about one dial of another look names the dials it needs instead, or
   * none: Mirror Loop leaves Loop Peaking and Loop Focus at the app's own, so
   * the maze's list would turn it away for dials its line never reads, and
   * its line asks for none so that a look with the dial taken out reads as
   * the dial at 0 and fails by name instead of stopping the run here.
   */
  look(id: string, need: string[] = ['feedbackZoom', 'feedbackTurn', 'feedbackDelay', 'feedbackGain', 'feedbackPeaking', 'feedbackContrast', 'feedbackFocus', 'feedbackHue', 'feedbackKey']): LoopSettings {
    const look = VIDEO_LOOKS.find((v) => v.id === id);
    if (!look) throw new Error(`no video look called ${id}`);
    const dials = Object.fromEntries(Object.entries(look.settings).filter(([key]) => key.startsWith('feedback'))) as Record<string, unknown>;
    for (const key of need) {
      if (typeof dials[key] !== 'number' || !Number.isFinite(dials[key])) throw new Error(`the look ${id} has no number for ${key}`);
    }
    return dials as LoopSettings;
  },
  /** The chain with Video Feedback at 0: whether it built a loop or moved the picture on. */
  async off() {
    const d = await gpu(), post = new WebGPUPostChain(d, F);
    post.sceneView(64, 64);
    const inner = post as unknown as { cur: number; loop: unknown };
    const e = d.createCommandEncoder();
    post.videoLoop(e, { feedback: 0 }, 1);
    const off = { cur: inner.cur, loop: !!inner.loop };
    post.videoLoop(e, { feedback: 1 }, 1);
    let made = inner.cur === 1;
    for (let k = 0; !made && k < 400; k++) { await new Promise((r) => setTimeout(r, 25)); post.videoLoop(e, { feedback: 1 }, 1); made = inner.cur === 1; }
    const on = { cur: inner.cur, loop: !!inner.loop };
    d.queue.submit([e.finish()]);
    await settle(d);
    post.videoLoop(d.createCommandEncoder(), { feedback: 0 }, 1);
    const after = { loop: !!inner.loop };
    post.dispose();
    return { off, on, after, format: PICTURE_FORMAT };
  },
};
(window as unknown as { vloop: typeof api }).vloop = api;
(window as unknown as { labReady: boolean }).labReady = true;
