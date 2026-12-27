/**
 * Reads the dye round every bubble once a frame, for the film Bubble Tint draws in it
 * (PLAN 38h-16cf; what was wrong and why it is done this way is in wgsl/filmRing.ts).
 *
 * One small compute pass after the plate's dye is packed: a workgroup a bubble, a cell of the
 * ring at a step. A crowd of 128 bubbles of 5 mm on a 1024 grid is about 70,000 steps, which is
 * less than the plate read before for one bubble 90 pixels wide, at twelve reads a pixel.
 *
 * Every frame and not only when the dye moves: the list is stamped whole by the solver
 * (air.ts), and which frame did that is not something this pass is told. It costs nothing
 * where Bubble Tint is 0 or no bubble is on the plate, since then it does not run.
 */
import { type PipelineCache, type Prep } from './kit';
import { type Opening } from './opening';
import { groupOf } from './groupCache';
import { FILM_RING_WGSL } from './wgsl/filmRing';

export const prepareFilmRing = (cache: PipelineCache, open: Opening): Prep[] => [cache.computePrep('filmRing', FILM_RING_WGSL, !open.bubbles)];

/** Lay each bubble's ring of dye into the bubbles' list. `dye` is the plate's packed dye; `film` the wetting film's share of the gap. */
export function layFilmRings(
  device: GPUDevice,
  pipelines: PipelineCache,
  encoder: GPUCommandEncoder,
  geo: { readonly data: GPUBuffer; readonly count: number } | null | undefined,
  dye: GPUTexture,
  film: number,
): void {
  if (!geo || geo.count === 0 || film <= 0) return;
  const pipe = pipelines.computePipeline('filmRing', FILM_RING_WGSL);
  if (!pipe) return;
  const pass = encoder.beginComputePass({ label: 'film rings' });
  pass.setPipeline(pipe);
  pass.setBindGroup(0, groupOf(device, pipe, [geo.data, dye]));
  pass.dispatchWorkgroups(geo.count);
  pass.end();
}
