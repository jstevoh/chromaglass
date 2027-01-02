/**
 * Forward ray-map caustic splat for the shaken dish's standing waves
 * (PLAN 48f-11, wgsl/plateFaraday.ts). Run by the plate before its display
 * only while Shaker is up, leaving `faraday.eta` untouched for plateSurface.ts
 * and glow.ts and reusing display binding 25 so no extra storage buffer slot
 * is needed (48c-4).
 */
import type { Disposer, PipelineCache, Prep } from './kit';
import { groupOf } from './groupCache';
import { FARADAY_DEPTH, FARADAY_INDEX } from '../lib/faraday';
import { PLATE_METRES } from './fluid/constants';
import { FARADAY_CAUSTIC_WGSL } from './wgsl/plateFaraday';
import type { Opening } from './opening';

const LENS = FARADAY_DEPTH * (1 - 1 / FARADAY_INDEX);
const ARGS_BYTES = 16;

/** What the plate keeps between frames: the fixed-point caustic buffer, its uniform, grid size and last throw gain. */
export interface FaradayCausticHold {
  buf: GPUBuffer | null;
  args: GPUBuffer | null;
  n: number;
  gain: number;
  /** The field width the uniform's dx was written for, metres (PLAN 58-2b). */
  dish?: number;
}

/** Pre-build the caustic splat pipeline: ahead when the opening look has the shaker on. */
export function prepareFaradayCaustic(cache: PipelineCache, open: Opening): Prep[] {
  return [cache.computePrep('faradayCaustic', FARADAY_CAUSTIC_WGSL, !(open.faraday || open.cornstarch))];
}

function releaseHold(disposer: Disposer, hold: FaradayCausticHold): void {
  if (hold.buf) disposer.release(hold.buf);
  if (hold.args) disposer.release(hold.args);
  hold.buf = null;
  hold.args = null;
  hold.n = 0;
  hold.gain = -1;
}

/**
 * Splat the forward-mapped rays of `eta` (`n × n` floats, metres) at throw
 * `gain` (`U.faraday`, 1 at real water) into `hold.buf`. Releases the buffers
 * when Shaker is off (`!eta || n < 4 || gain <= 0.5`).
 */
export function holdFaradayCaustic(
  device: GPUDevice,
  disposer: Disposer,
  pipelines: PipelineCache,
  encoder: GPUCommandEncoder,
  hold: FaradayCausticHold,
  eta: GPUBuffer | null | undefined,
  n: number,
  gain: number,
  dishMetres = PLATE_METRES,
): GPUBuffer | null {
  if (!eta || n < 4 || gain <= 0.5) {
    releaseHold(disposer, hold);
    return null;
  }
  const pipe = pipelines.computePipeline('faradayCaustic', FARADAY_CAUSTIC_WGSL);
  if (!pipe) return null;
  if (hold.n !== n || !hold.buf || !hold.args) {
    releaseHold(disposer, hold);
    hold.buf = disposer.track(device.createBuffer({
      label: 'faraday caustic',
      size: n * n * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    }));
    hold.args = disposer.track(device.createBuffer({
      label: 'faraday caustic args',
      size: ARGS_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    }));
    hold.n = n;
  }
  // dx is the waves' cell in metres: the solver's field over n (PLAN 58-2b),
  // which the wave solve itself takes from the same dish (faraday.ts).
  if (hold.gain !== gain || hold.dish !== dishMetres) {
    const lens = LENS * Math.max(gain, 1);
    device.queue.writeBuffer(hold.args, 0, new Float32Array([n, lens, dishMetres / n, 0]));
    hold.gain = gain;
    hold.dish = dishMetres;
  }
  encoder.clearBuffer(hold.buf);
  const g = Math.ceil(n / 8);
  const pass = encoder.beginComputePass({ label: 'faraday caustic' });
  pass.setPipeline(pipe);
  pass.setBindGroup(0, groupOf(device, pipe, [hold.args, eta, hold.buf]));
  pass.dispatchWorkgroups(g, g);
  pass.end();
  return hold.buf;
}
