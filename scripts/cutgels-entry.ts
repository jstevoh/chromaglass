/** The page `npm run cutgels` draws in: the app's own post chain over a made picture, with no solver (scripts/cutgels.mjs). */
import { WebGPUPostChain } from '../src/gpu/post';
import { PRESETS } from '../src/presets';
import { CUT_LOOKS } from '../src/presetsCut';
import { blendLooks, targetLook } from '../src/lib/lookFade';
import { lerpSettings } from '../src/lib/sequencer';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../src/types';

let device: GPUDevice;
let chain: WebGPUPostChain;
const errors: string[] = [];
const pipes = new Map<string, GPURenderPipeline>();

/** What stands in for the liquid: a colour at `p`, in units of the frame's short side, y up. */
export interface Shot { pic?: string; turn?: number; seconds?: number; dimmer?: number; skip?: boolean }

const api = {
  looks: () => CUT_LOOKS.map(d => PRESETS.find(p => p.id === d.id)!).map(p => ({ id: p.id, settings: p.settings })),
  /** A look's own Dish Edge. */
  dish: (id: string) => PRESETS.find(p => p.id === id)!.settings.dishVignette ?? 0,
  /** A look's change into another as the desk's fade and a sequencer's glide each lay it, a tick at a time. */
  fade(a: string, b: string, ticks: number, amount: keyof VisualizerSettings, kind: keyof VisualizerSettings, dial: keyof VisualizerSettings) {
    const look = (id: string) => targetLook(DEFAULT_SETTINGS, PRESETS.find(p => p.id === id)!.settings);
    const from = look(a), to = look(b);
    const read = (s: Partial<VisualizerSettings>) => ({ kind: s[kind] as string, amount: s[amount] as number, dial: s[dial] as number });
    const t = Array.from({ length: ticks + 1 }, (_, i) => i / ticks);
    return { from: read(from), to: read(to), desk: t.map(k => read(blendLooks(from, to, k))), stage: t.map(k => read(lerpSettings(from, to, k))) };
  },
  /** One frame through the chain: the picture, the gels, the slit-scan camera, the finish. RGBA bytes, top row first. The camera keeps its film from one call to the next; `cut` throws it away. */
  async frame(w: number, h: number, settings: Partial<VisualizerSettings>, o: Shot = {}, read = true): Promise<Uint8Array> {
    if (!device) {
      const adapter = await navigator.gpu.requestAdapter();
      device = await adapter!.requestDevice({ requiredFeatures: adapter!.features.has('float32-filterable') ? ['float32-filterable'] : [] });
      device.addEventListener('uncapturederror', e => errors.push((e as GPUUncapturedErrorEvent).error.message));
      chain = new WebGPUPostChain(device, 'rgba8unorm');
    }
    const target = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const enc = device.createCommandEncoder();
    const picture = chain.sceneView(w, h);
    const code = `@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32((i << 1u) & 2u) * 2 - 1, f32(i & 2u) * 2 - 1, 0, 1); }
      @fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f { let p = (q.xy * 2 - vec2f(${w}, ${h})) / ${2 * Math.min(w, h)}; return vec4f(${o.pic ?? 'vec3f(0.5, 0.25, 0.2)'}, 1); }`;
    let pipe = pipes.get(code);
    if (!pipe) {
      const module = device.createShaderModule({ code });
      pipes.set(code, pipe = device.createRenderPipeline({ layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format: chain.pictureFormat }] } }));
    }
    const p = enc.beginRenderPass({ colorAttachments: [{ view: picture, loadOp: 'clear', storeOp: 'store' }] });
    p.setPipeline(pipe); p.draw(3); p.end();
    if (!o.skip) { chain.gels(enc, settings, o.turn ?? 0); chain.slitScan(enc, settings, o.seconds ?? 0); }
    chain.finish(enc, target.createView(), { dimmer: o.dimmer ?? 1, markOn: 0, markRect: [0.5, 0.5, 0.1, 0.1], markGrade: [1, 1, 1, 0], markBlend: 0 });
    const row = Math.ceil(w * 4 / 256) * 256;
    const buf = read ? device.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }) : null;
    if (buf) enc.copyTextureToBuffer({ texture: target }, { buffer: buf, bytesPerRow: row }, [w, h]);
    device.queue.submit([enc.finish()]);
    const out = new Uint8Array(buf ? w * h * 4 : 0);
    if (!buf) await device.queue.onSubmittedWorkDone();
    if (buf) {
      await buf.mapAsync(GPUMapMode.READ);
      const src = new Uint8Array(buf.getMappedRange());
      for (let y = 0; y < h; y++) out.set(src.subarray(y * row, y * row + w * 4), y * w * 4);
      buf.destroy();
    }
    target.destroy();
    return out;
  },
  /** Fresh film in the slit-scan camera's next frame. */
  cut() { if (chain) chain.slitScan(device.createCommandEncoder(), { slitScan: 0 }, 0); },
  errors: () => errors.splice(0),
};
export type GelApi = typeof api;
Object.assign(window, { gelLab: api, labReady: true });
