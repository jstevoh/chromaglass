// The lab, and the flash guard's probe beside it, for `npm run gpufeat`
// (PLAN 52-11): the same plate and the same frames measured on a device
// granted half precision and subgroups and on one that was not.
import './lab-entry';
import { WebGPUFrameProbe } from '../src/gpu/probe';
import { shaderCaps, specialise } from '../src/gpu/shaderCaps';
import { PROBE_KERNELS } from '../src/gpu/wgsl/probe';
import { STATS_KERNELS } from '../src/gpu/wgsl/stats';

type Lab = { solver(): { device: GPUDevice } };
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
  /** Which of the reductions this device compiles with subgroups: the text `PipelineCache.module` hands it. */
  cut() {
    const caps = shaderCaps(lab().solver()['device'] as GPUDevice);
    const kernels: Record<string, string> = {
      probeTiles: PROBE_KERNELS.probeTiles, probeFold: PROBE_KERNELS.probeFold,
      statsTiles: STATS_KERNELS.statsTiles, statsFold: STATS_KERNELS.statsFold,
    };
    return Object.fromEntries(Object.entries(kernels).map(([k, code]) => [k, specialise(code, caps).includes('subgroupAdd(')]));
  },
};
(window as unknown as { gpufeat: typeof api }).gpufeat = api;
