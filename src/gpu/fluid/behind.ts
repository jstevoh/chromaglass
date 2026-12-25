/**
 * The parts of the fluid's step, and of what is read back from it, that wait
 * for their kernels to be built behind the show (`PipelineCache.startsBuilt`,
 * ../kit.ts, which says how a part waits), and the list of kernels each one
 * waits for. A list is made once and kept: the step asks on every step.
 *
 * What was measured (PLAN 53-12d-4). `npm run openingtime -- --bar` on main
 * ac67618 (software WebGPU, 2026-12-25) had Classic ask WebGPU for 76
 * pipelines before its first step, against the owner's bar of 52. Every one
 * is waited for in the dark on a cold start, and Metal compiles each from
 * nothing. The levelling, the slump and Film Hold had gone behind already
 * (`STEP_BUILDS`, `slumpBuilds`, `FILM_BUILDS`); these are the next ones,
 * picked by one question: what is on the plate if the first second runs
 * without it?
 *
 * - The colour spreading by diffusion (`disperseBuilds`). Food dye's
 *   Dm is 4e-10 m²/s (`D_MOLECULAR`), so in a second an edge of colour
 *   softens by about √(2·Dm·t) = 0.03 mm, a fraction of a cell. Oil Bodies'
 *   split and join go with it; the slump asks for those two as well, so it
 *   waits for both lists.
 * - The lamp's heat carried with the liquid (`HEAT_BUILDS`). The plate opens
 *   at one temperature, so there is nothing to carry until the lamp has
 *   warmed a part of it, and the heat it does lay meanwhile stays where it
 *   was laid until the carry starts.
 * - The clamp on a face that asks more than its substeps can carry
 *   (`CLAMP_BUILDS`). Without it the asked sum stands, which holds a face
 *   tighter than it needs and never makes colour (`clampCarried`).
 * - The field read back for the CPU's readers, the bead camera and the dye's
 *   regulator (`READ_BUILDS`). They have always run on a field some frames
 *   old, and on none at all for the first ones.
 * - The liquid kept against a lost device (`KEEP_BUILDS`, keep.ts). It is
 *   skipped whole and tried again three seconds later.
 *
 * What is not here, and why: a part whose absence leaves a mark the plate
 * keeps (the colour's carry split by liquid would smear the oil's colour into
 * the water), one that would be seen to arrive (the bead's rings, the
 * bubbles), and the flash guard's probe, which must see the first frames.
 */
import { kernel } from '../wgsl/fluid';
import { R32, RGBA32, VEL } from './constants';

/** A part's kernels as the pipeline cache names them, with their code. */
export type Builds = readonly (readonly [string, string])[];

/** The solver's own kernels under the names `prepare` gives them. */
export const named = (list: readonly (readonly [string, GPUTextureFormat])[]): Builds =>
  list.map(([name, format]) => [`${name}:${format}`, kernel(name, format)] as const);

/** A thin gap's kernel, under the key `hsRun` and `thinPipe` ask it by. */
const thin = (name: string): Builds => [[`${name}:thin`, kernel(name, 'rgba16float')]];

export const HEAT_BUILDS = thin('heatPack');
export const CLAMP_BUILDS = thin('carryClamped');
export const READ_BUILDS = named([['downsample', RGBA32]]);
export const KEEP_BUILDS = named([['carryArea', R32], ['carryArea', RGBA32], ['carryArea', VEL], ['mixBeadFold', RGBA32]]);

const spreads = new Map<GPUTextureFormat, Builds>();
/** The colour's diffusion at this dye format, with Oil Bodies' split and join around it. */
export function disperseBuilds(dye: GPUTextureFormat): Builds {
  let list = spreads.get(dye);
  if (!list) spreads.set(dye, list = named([['dyeDisperse', dye], ['bodyWater', dye], ['bodyJoin', dye]]));
  return list;
}

/** Whether a thin gap's kernel (`thinBuilds`) is one the thin step can start without. */
export function thinWaits(key: string, dye: GPUTextureFormat): boolean {
  return key === HEAT_BUILDS[0][0] || key === CLAMP_BUILDS[0][0] || key === disperseBuilds(dye)[0][0];
}
