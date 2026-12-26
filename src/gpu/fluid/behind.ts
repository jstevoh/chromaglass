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
 * bubbles, and the oil's own pull at its faces: it waited here until PLAN
 * 53-12d-4i, on the reasoning that a rounding begun a fraction of a second late
 * is the same rounding; but a look at rest, Lava Pop, has no other motion, so
 * every drop started at once when it came, 0 to 0.10 cells a step within three
 * steps, and a drop is furthest from round, so pulls hardest, at its first),
 * and the flash guard's probe, which must see the first frames.
 */
import { kernel } from '../wgsl/fluid';
import type { Opening } from '../opening';
import { R32, RGBA32, THIN_GAP_KERNELS, VEL } from './constants';

/** A part's kernels as the pipeline cache names them, with their code. */
export type Builds = readonly (readonly [string, string])[];

/** The solver's own kernels under the names `prepare` gives them. */
export const named = (list: readonly (readonly [string, GPUTextureFormat])[]): Builds =>
  list.map(([name, format]) => [`${name}:${format}`, kernel(name, format)] as const);

/** A thin gap's kernel, under the key `hsRun` and `thinPipe` ask it by. */
const thin = (name: string): Builds => [[`${name}:thin`, kernel(name, 'rgba16float')]];

/** The heat's own pack and its carry, in the velocity's format (`carryHeat`, passes.ts). */
export const HEAT_BUILDS: Builds = [...thin('heatPack'), ...named([['bodyAdvectSub', VEL]])];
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

/**
 * Whether a thin gap's kernel (`thinBuilds`) is one the thin step can start
 * without. The heat's carry is the colour's own where the dye is kept in the
 * velocity's format (a GPU that cannot filter full floats): not spared there.
 */
export function thinWaits(key: string, dye: GPUTextureFormat): boolean {
  return key === HEAT_BUILDS[0][0] || (dye !== VEL && key === HEAT_BUILDS[1][0]) || key === CLAMP_BUILDS[0][0] || key === disperseBuilds(dye)[0][0];
}

/** The thin step's own kernels, as [pipeline key, code]. */
export function thinBuilds(dye: GPUTextureFormat): [string, string][] {
  return [
    ...THIN_GAP_KERNELS.map((name): [string, string] => [`${name}:thin`, kernel(name, 'rgba16float')]),
    [`scaleDye:${VEL}`, kernel('scaleDye', VEL)],
    [`bodyAdvectSub:${dye}`, kernel('bodyAdvectSub', dye)],
    [`bodyAdvectSub:${VEL}`, kernel('bodyAdvectSub', VEL)],
    [`dyeDisperse:${dye}`, kernel('dyeDisperse', dye)],
  ];
}

/** The thin kernels most looks never run (53-12d-4b): walls' first guess, and the unfused colour's carry. `prepare` waits only for looks that do; the step's own readiness for none. */
function thinSpares(key: string, dye: GPUTextureFormat): boolean {
  return key === 'hsKrylov:thin' || (dye !== VEL && key === `bodyAdvectSub:${dye}`);
}

/** Whether `prepare` holds the opening for this thin kernel: not one that waits behind the show, and a spare one only for a look that runs it. */
export function thinHeld(key: string, dye: GPUTextureFormat, open: Opening): boolean {
  return !thinWaits(key, dye) && (!thinSpares(key, dye) || (key === 'hsKrylov:thin' ? open.walls : !open.oilBodies || open.chemistry));
}

/** Whether the thin step may start while this kernel is still unbuilt. */
export function thinOptional(key: string, dye: GPUTextureFormat): boolean {
  return thinSpares(key, dye) || thinWaits(key, dye);
}
