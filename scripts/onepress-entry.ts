/**
 * The lab, with what `npm run onepress` needs beside it (PLAN 53-2e): the
 * slosh dish's kernels and the solver's `addSlosh`, built before the first
 * step. The app builds them behind the show and the dish waits for them
 * (`WebGPUSlosh.ready`, gpu/opening.ts `slosh`), so a lab that never built
 * them steps the gap alone whatever it is handed, and a check asking whether
 * the dish adds a second push would read none. Its own entry so that the lab
 * every other check opens is not changed by it.
 */
import '../scripts/lab-entry';
import { WebGPUFluid } from '../src/gpu/fluid';
import { WebGPUSlosh } from '../src/gpu/slosh';
import { openingOf } from '../src/gpu/opening';

const lab = (window as unknown as { lab: { solver: () => WebGPUFluid } }).lab;

(window as unknown as { pressLab: unknown }).pressLab = {
  /** Build the dish's kernels and `addSlosh`, as a look that tips its dish from its first step builds them ahead. Returns how many of each were asked and built. */
  async prepareDish() {
    const device = lab.solver()['device'] as GPUDevice;
    const open = openingOf({ thinGap: 1, plateRock: 1, frameSway: 1 });
    const fluid = WebGPUFluid.prepare(device, { float32Filterable: device.features.has('float32-filterable') }, open).filter((p) => /slosh/i.test(p.key));
    const dish = WebGPUSlosh.prepare(device, open);
    let built = 0;
    for (const p of [...fluid, ...dish]) if (await p.build()) built++;
    return { open: open.slosh, asked: fluid.length + dish.length, fluid: fluid.map((p) => p.key), built };
  },
};
