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
   * For each reduction, whether this device compiled it with subgroups: a
   * module whose text is that kernel cut for this device and holds
   * `subgroupAdd(`. Run after the probe and the stats, which build them.
   */
  cut() {
    const device = lab().solver()['device'] as GPUDevice;
    const caps = shaderCaps(device);
    const seen = compiled.get(device) ?? new Set<string>();
    const kernels: Record<string, string> = {
      probeTiles: PROBE_KERNELS.probeTiles, probeFold: PROBE_KERNELS.probeFold,
      statsTiles: STATS_KERNELS.statsTiles, statsFold: STATS_KERNELS.statsFold,
    };
    return Object.fromEntries(Object.entries(kernels).map(([k, code]) => {
      const cut = specialise(code, caps);
      return [k, seen.has(cut) ? cut.includes('subgroupAdd(') : 'not compiled'];
    }));
  },
};
(window as unknown as { gpufeat: typeof api }).gpufeat = api;
