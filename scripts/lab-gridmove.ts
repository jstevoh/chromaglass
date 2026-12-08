/**
 * The lab, with what `npm run gridmove`'s lab half needs beside it (PLAN
 * 47p-7c-2t): the show's own lists of what it builds ahead and behind
 * (`WebGPUFluid.prepare`, as `gpu/prepare.ts` builds them) and the cache's
 * ledger of what was built on a frame. Its own entry so that the lab every
 * other check opens is not changed by it.
 */
import '../scripts/lab-entry';
import { PipelineCache } from '../src/gpu/kit';
import { WebGPUFluid } from '../src/gpu/fluid';
import { TAKE_OVER_KEYS, moveWay } from '../src/gpu/fluid/move';
import { openingOf } from '../src/gpu/opening';

const lab = (window as unknown as { lab: { solver: () => WebGPUFluid } }).lab;

(window as unknown as { moveLab: unknown }).moveLab = {
  /** Every pipeline the show builds ahead and behind for a thin opening; `ahead` false is `?swap=0`'s list. */
  async prepare(ahead: boolean) {
    moveWay.ahead = ahead;
    const device = lab.solver()['device'] as GPUDevice;
    const open = openingOf({ thinGap: 1 });
    const preps = WebGPUFluid.prepare(device, { float32Filterable: device.features.has('float32-filterable') }, open);
    let built = 0;
    for (const p of preps) if (await p.build()) built++;
    return { thin: open.thinGap, asked: preps.length, built };
  },
  /** The move's own list (gpu/fluid/move.ts). */
  keys: [...TAKE_OVER_KEYS],
  /** The ledger's builds on a frame so far, by name. */
  onFrame: () => PipelineCache.ledger().onFrame.map((e) => e.name),
};
