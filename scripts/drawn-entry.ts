/** The page `npm run drawn` draws in: the app's own post chain over a flat picture, with no solver (scripts/drawn.mjs). */
import { WebGPUPostChain } from '../src/gpu/post';
import { PRESETS } from '../src/presets';
import { DRAWN_LOOKS } from '../src/presetsDrawn';
import type { VisualizerSettings } from '../src/types';

let device: GPUDevice;
let chain: WebGPUPostChain;
const errors: string[] = [];

const api = {
  looks: () => DRAWN_LOOKS.map(d => PRESETS.find(p => p.id === d.id)!).map(p => ({ id: p.id, settings: p.settings })),
  /** One frame through the chain: the picture `[left, right]`, the figure over it, the finish. RGBA bytes, top row first. */
  async frame(w: number, h: number, settings: Partial<VisualizerSettings>, turn: number, o: { left?: number[]; right?: number[]; dimmer?: number; skip?: boolean; light?: number } = {}): Promise<Uint8Array> {
    if (!device) {
      const adapter = await navigator.gpu.requestAdapter();
      device = await adapter!.requestDevice({ requiredFeatures: adapter!.features.has('float32-filterable') ? ['float32-filterable'] : [] });
      device.addEventListener('uncapturederror', e => errors.push((e as GPUUncapturedErrorEvent).error.message));
      chain = new WebGPUPostChain(device, 'rgba8unorm');
    }
    chain.light = o.light ?? 0;
    const target = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const enc = device.createCommandEncoder();
    const left = o.left ?? [0.5, 0.25, 0.2], right = o.right ?? left;
    const picture = chain.sceneView(w, h);
    enc.beginRenderPass({ colorAttachments: [{ view: picture, loadOp: 'clear', storeOp: 'store', clearValue: [...left, 1] }] }).end();
    if (right !== left) {
      const module = device.createShaderModule({ code: `@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let p = array(vec2f(0, -1), vec2f(1, -1), vec2f(0, 1), vec2f(0, 1), vec2f(1, -1), vec2f(1, 1)); return vec4f(p[i], 0, 1); }
        @fragment fn fs() -> @location(0) vec4f { return vec4f(${right.map(v => v.toFixed(4)).join(', ')}, 1); }` });
      const pipe = device.createRenderPipeline({ layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format: chain.pictureFormat }] } });
      const p = enc.beginRenderPass({ colorAttachments: [{ view: picture, loadOp: 'load', storeOp: 'store' }] });
      p.setPipeline(pipe); p.draw(6); p.end();
    }
    if (!o.skip) chain.drawn(enc, settings, turn);
    chain.finish(enc, target.createView(), { dimmer: o.dimmer ?? 1, markOn: 0, markRect: [0.5, 0.5, 0.1, 0.1], markGrade: [1, 1, 1, 0], markBlend: 0 });
    const row = Math.ceil(w * 4 / 256) * 256;
    const buf = device.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    enc.copyTextureToBuffer({ texture: target }, { buffer: buf, bytesPerRow: row }, [w, h]);
    device.queue.submit([enc.finish()]);
    await buf.mapAsync(GPUMapMode.READ);
    const src = new Uint8Array(buf.getMappedRange()), out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) out.set(src.subarray(y * row, y * row + w * 4), y * w * 4);
    buf.destroy(); target.destroy();
    return out;
  },
  errors: () => errors.splice(0),
};
export type DrawnApi = typeof api;
Object.assign(window, { drawnLab: api, labReady: true });
