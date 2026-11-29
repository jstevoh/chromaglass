// The lab, and the flash guard's probe beside it, for `npm run gpufeat`
// (PLAN 52-11): the same plate and the same frames measured on a device
// granted half precision and subgroups and on one that was not.
import './lab-entry';
import { WebGPUFrameProbe } from '../src/gpu/probe';
import { shaderCaps, specialise } from '../src/gpu/shaderCaps';
import { PROBE_KERNELS } from '../src/gpu/wgsl/probe';
import { STATS_KERNELS } from '../src/gpu/wgsl/stats';

type Lab = { solver(): { device: GPUDevice } };

/*
  Every shader each device was handed, as it was handed it: the check asks
  what was compiled, not what `specialise` would say if asked again (the
  check-skeptic's first control made `module()` compile the tree on every
  device and the old (c) still read true, because it only re-ran the cut).
*/
const compiled = new WeakMap<GPUDevice, Set<string>>();
const make = GPUDevice.prototype.createShaderModule;
GPUDevice.prototype.createShaderModule = function (this: GPUDevice, d: GPUShaderModuleDescriptor) {
  let set = compiled.get(this);
  if (!set) { set = new Set(); compiled.set(this, set); }
  set.add(d.code);
  return make.call(this, d);
};
const lab = () => (window as unknown as { lab: Lab }).lab;

const api = {
  /** White rectangles on black at w × h, read by the real probe: the mean it gives. */
  async probe(w: number, h: number, rects: [number, number, number, number][]) {
    const device = lab().solver()['device'] as GPUDevice;
    const probe = new WebGPUFrameProbe(device);
    const tex = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    const paint = probe.painter('rgba8unorm', rects);
    const enc = device.createCommandEncoder();
    paint(enc, tex.createView());
    device.queue.submit([enc.finish()]);
    const mean = await probe.measureNow(tex);
    probe.dispose();
    tex.destroy();
    return mean;
  },
  /**
   * One white rectangle on black at w × h, read by the real probe as tiles
   * (14r): each tile's linear red sum and pixel count, so the check can ask
   * which tile the light landed in and whether every pixel was counted once.
   */
  async probeTiles(w: number, h: number, rect: [number, number, number, number]) {
    const device = lab().solver()['device'] as GPUDevice;
    const probe = new WebGPUFrameProbe(device);
    const tex = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    const paint = probe.painter('rgba8unorm', [rect]);
    const enc = device.createCommandEncoder();
    paint(enc, tex.createView());
    device.queue.submit([enc.finish()]);
    const into = { cols: 8, rows: 8, r: new Float32Array(64), g: new Float32Array(64), b: new Float32Array(64), pixels: new Float32Array(64) };
    await probe.measureNow(tex, 0, 1, into);
    probe.dispose();
    tex.destroy();
    return { r: Array.from(into.r), pixels: Array.from(into.pixels) };
  },
  /**
   * A half-float frame (the HDR canvas's format, 52-3) filled with one
   * encoded colour, read by the real probe told the screen's gamut and top:
   * the mean luminance it gives.
   */
  async probeLight(w: number, h: number, colour: [number, number, number], gamut: number, top: number) {
    const device = lab().solver()['device'] as GPUDevice;
    const probe = new WebGPUFrameProbe(device);
    const tex = device.createTexture({ size: [w, h], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    const enc = device.createCommandEncoder();
    const [r, g, b] = colour;
    enc.beginRenderPass({ colorAttachments: [{ view: tex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r, g, b, a: 1 } }] }).end();
    device.queue.submit([enc.finish()]);
    const into = { cols: 8, rows: 8, r: new Float32Array(64), g: new Float32Array(64), b: new Float32Array(64), pixels: new Float32Array(64) };
    const mean = await probe.measureNow(tex, gamut, top, into);
    probe.dispose();
    tex.destroy();
    const n = into.pixels.reduce((a, v) => a + v, 0);
    const sum = (a: Float32Array) => a.reduce((x, v) => x + v, 0) / n;
    return { mean, rgb: [sum(into.r), sum(into.g), sum(into.b)] };
  },
  /**
   * The live path (14r's rung): `measure()` as the frame loop calls it,
   * through the readback ring, on a big frame and then a quarter-size one of
   * another known mean, waiting between frames as a frame would. Every
   * reading it hands back, in order.
   */
  async probeLive(big: [number, number, number, number][], small: [number, number, number, number][]) {
    const device = lab().solver()['device'] as GPUDevice;
    const probe = new WebGPUFrameProbe(device);
    const frameOf = (w: number, h: number, rects: [number, number, number, number][]) => {
      const tex = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      const enc = device.createCommandEncoder();
      probe.painter('rgba8unorm', rects)(enc, tex.createView());
      device.queue.submit([enc.finish()]);
      return tex;
    };
    const a = frameOf(320, 180, big), b = frameOf(160, 90, small);
    const readings: { frame: string; lum: number | null }[] = [];
    for (let i = 0; i < 24; i++) {
      const which = i < 12 ? 'big' : 'small';
      probe.measure(which === 'big' ? a : b);
      readings.push({ frame: which, lum: probe.luminance });
      await device.queue.onSubmittedWorkDone();
      await new Promise((r) => setTimeout(r, i % 3 === 0 ? 0 : 20));
    }
    probe.dispose();
    a.destroy(); b.destroy();
    return readings;
  },
  /**
   * For each reduction, whether this device compiled it with subgroups: a
   * module whose text is that kernel cut for this device and holds
   * `subgroupAdd(`. Run after the probe and the stats, which build them.
   */
  cut() {
    const device = lab().solver()['device'] as GPUDevice;
    const caps = shaderCaps(device);
    const seen = compiled.get(device) ?? new Set<string>();
    const kernels: Record<string, string> = {
      probeTiles: PROBE_KERNELS.probeTiles,
      statsTiles: STATS_KERNELS.statsTiles, statsFold: STATS_KERNELS.statsFold,
    };
    return Object.fromEntries(Object.entries(kernels).map(([k, code]) => {
      const cut = specialise(code, caps);
      return [k, seen.has(cut) ? cut.includes('subgroupAdd(') : 'not compiled'];
    }));
  },
};
(window as unknown as { gpufeat: typeof api }).gpufeat = api;
