// Bundled into a page by scripts/lab.mjs for `npm run videosignal` (PLAN 59-19b):
// the old video machines on their own, with a drawn picture for a plate.
import { VideoSignal, type SignalSettings } from '../src/gpu/videoSignal';
import { WebGPUPostChain } from '../src/gpu/post';
import { VIDEO_LOOKS } from '../src/presetsVideo';

const F = 'rgba8unorm' as const;
let device: GPUDevice | null = null;
/** What the GPU refused: thrown inside the event's own handler it would turn nothing red. */
const refused: string[] = [];
async function gpu(): Promise<GPUDevice> {
  if (!device) {
    device = await (await navigator.gpu.requestAdapter())!.requestDevice();
    device.onuncapturederror = (e) => { refused.push(e.error.message); };
  }
  return device;
}
async function settle(d: GPUDevice): Promise<void> {
  await d.queue.onSubmittedWorkDone();
  await new Promise((r) => setTimeout(r, 0));
  if (refused.length) throw new Error(`the GPU refused: ${refused.splice(0).join(' | ').slice(0, 400)}`);
}
const passes = (s: SignalSettings) => (s.raster ? 1 : 0) + (s.tape || s.glitch || s.colorizer ? 1 : 0);

const api = {
  /**
   * The picture `draw` (the source of a function of u and v, v up, to a colour
   * of 0 to 255) put through the machines at each of `times`, one instance
   * throughout (settings may be a function of the time, as source); the pictures at the times in `keep`, rows from the bottom up.
   */
  async run(given: SignalSettings | string, draw: string, times: number[], keep: number[], w = 480, h = 360, physical = false) {
    const over = typeof given === 'string' ? (0, eval)(`(${given})`) as (t: number) => SignalSettings : () => given, s = over(0);
    const d = await gpu(), at = (0, eval)(`(${draw})`) as (u: number, v: number) => number[];
    const tex = () => d.createTexture({ size: [w, h], format: F, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST });
    const pair = [tex(), tex()], px = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = at((x + 0.5) / w, (y + 0.5) / h); px.set([c[0], c[1], c[2], 255], (y * w + x) * 4); }
    const load = () => d.queue.writeTexture({ texture: pair[0] }, px, { bytesPerRow: w * 4 }, [w, h]);
    // The pipelines are built off to the side: a first signal waits for them, so the one measured starts whole.
    const warm = new VideoSignal(d, F);
    for (let k = 0; ; k++) {
      load();
      const e = d.createCommandEncoder(), cur = warm.draw(e, pair, 0, s, 0, false);
      d.queue.submit([e.finish()]);
      if (cur === passes(s) % 2 && k > 0) break;
      if (k > 400) throw new Error('videosignal: the pipelines never came');
      await new Promise((r) => setTimeout(r, 25));
    }
    warm.dispose();
    const signal = new VideoSignal(d, F), row = Math.ceil(w * 4 / 256) * 256, out: number[][] = [];
    const buf = d.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    for (let i = 0; i < times.length; i++) {
      load();
      const e = d.createCommandEncoder(), cur = signal.draw(e, pair, 0, over(times[i]), times[i], physical);
      if (!keep.includes(i)) { d.queue.submit([e.finish()]); continue; }
      e.copyTextureToBuffer({ texture: pair[cur] }, { buffer: buf, bytesPerRow: row }, [w, h]);
      d.queue.submit([e.finish()]);
      await buf.mapAsync(GPUMapMode.READ);
      const all = new Uint8Array(buf.getMappedRange()), got: number[] = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w * 4; x++) got.push(all[y * row + x]);
      buf.unmap();
      out.push(got);
    }
    await settle(d);
    signal.dispose(); pair[0].destroy(); pair[1].destroy(); buf.destroy();
    return out;
  },
  /** One flat colour through the app's own half-float chain, on display values or on light: the middle pixel, 0 to 1. */
  async chainPixel(s: SignalSettings, rgb: [number, number, number], light: boolean) {
    const d = await gpu(), post = new WebGPUPostChain(d, F), inner = post as unknown as { cur: number; targets: GPUTexture[]; light: number };
    for (let k = 0; k < 400; k++) {
      const view = post.sceneView(64, 64), from = inner.cur, e = d.createCommandEncoder();
      inner.light = light ? 1 : 0;
      e.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: { r: rgb[0], g: rgb[1], b: rgb[2], a: 1 } }] }).end();
      post.videoSignal(e, s, 1);
      d.queue.submit([e.finish()]);
      if (inner.cur !== from) break;
      await new Promise((r) => setTimeout(r, 25));
    }
    // The chain's pictures cannot be copied out, so one is drawn into one that can.
    const out = d.createTexture({ size: [1, 1], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const mod = d.createShaderModule({ code: '@group(0) @binding(0) var t: texture_2d<f32>; @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i % 2u) * 4.0 - 1.0, f32(i / 2u) * 4.0 - 1.0, 0.0, 1.0); } @fragment fn fs() -> @location(0) vec4f { return textureLoad(t, vec2i(32, 32), 0); }' });
    const pipe = d.createRenderPipeline({ layout: 'auto', vertex: { module: mod, entryPoint: 'vs' }, fragment: { module: mod, entryPoint: 'fs', targets: [{ format: 'rgba16float' }] } });
    const buf = d.createBuffer({ size: 256, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), e = d.createCommandEncoder();
    const p = e.beginRenderPass({ colorAttachments: [{ view: out.createView(), loadOp: 'clear', storeOp: 'store' }] });
    p.setPipeline(pipe); p.setBindGroup(0, d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: inner.targets[inner.cur].createView() }] })); p.draw(3); p.end();
    e.copyTextureToBuffer({ texture: out }, { buffer: buf, bytesPerRow: 256 }, [1, 1]);
    d.queue.submit([e.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const half = (h: number) => { const x = (h >> 10) & 31, m = h & 1023; return (h >> 15 ? -1 : 1) * (x ? 2 ** (x - 15) * (1 + m / 1024) : m * 2 ** -24); };
    const got = [...new Uint16Array(buf.getMappedRange(), 0, 3)].map(half);
    buf.unmap(); await settle(d); out.destroy(); buf.destroy(); post.dispose();
    return got;
  },
  /** The app's own chain: which of its two pictures it is on with everything at 0, with each machine up alone, and at 0 again. */
  async chain() {
    const d = await gpu(), post = new WebGPUPostChain(d, F);
    const inner = post as unknown as { cur: number; signal: unknown };
    const go = async (s: SignalSettings, want: number) => {
      for (let k = 0; k < 400; k++) {
        post.sceneView(64, 64);
        const from = inner.cur, e = d.createCommandEncoder();
        post.videoSignal(e, s, 1);
        d.queue.submit([e.finish()]);
        const moved = inner.cur !== from;
        if (moved === (want === 1)) return { moved, built: !!inner.signal };
        await new Promise((r) => setTimeout(r, 25));
      }
      return { moved: false, built: !!inner.signal };
    };
    const res = { off: await go({}, 0), tape: await go({ tape: 1 }, 1), glitch: await go({ glitch: 1 }, 1), colorizer: await go({ colorizer: 1 }, 1), raster: await go({ raster: 1 }, 1), after: await go({ tapeTear: 1 }, 0) };
    await settle(d);
    post.dispose();
    return res;
  },
  /**
   * A video look's own scan processor dials, off the look list, as the loop's lab reads a look's
   * loop dials (59-19h): a line about a look reads the look as it ships, so that a dial taken out
   * of the look, or one a later retune lowers, turns its line red where a copy of the number
   * written into the check would go on passing. A dial the look does not carry comes back as 0,
   * which is what the plate draws for it.
   */
  look(id: string): { rasterLines: number; rasterHeight: number; rasterSmooth: number } {
    const look = VIDEO_LOOKS.find((v) => v.id === id);
    if (!look) throw new Error(`no video look called ${id}`);
    const dial = (key: string) => { const v = (look.settings as Record<string, unknown>)[key]; return typeof v === 'number' && Number.isFinite(v) ? v : 0; };
    return { rasterLines: dial('rasterLines'), rasterHeight: dial('rasterHeight'), rasterSmooth: dial('rasterSmooth') };
  },
};
(window as unknown as { vsig: typeof api }).vsig = api;
(window as unknown as { labReady: boolean }).labReady = true;
