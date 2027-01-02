

import { SPLAT_KERNELS } from './fluid/splats';
import { MIX_POUR_KERNELS } from './fluid/mixPour';
import { GAP_KERNELS } from './fluid/gap';
import { PHASE_KERNELS } from './fluid/phase';
import { DROP_DYE_KERNELS } from './fluid/dropDye';
import { PHASE_FORCE_KERNELS } from './fluid/phaseForces';
import { LABYRINTH_KERNELS } from './fluid/labyrinth';
import { PRESSURE_KERNELS } from './fluid/pressure';
import { MG_TAIL_KERNELS } from './fluid/mgTail';
import { ACROSS, CARRY_KERNELS } from './fluid/carry';
import { FORCE_KERNELS } from './fluid/forces';
import { MARANGONI_KERNELS } from './fluid/marangoni';
import { OIL_KERNELS } from './fluid/oil';
import { OIL_DYE_CARRY_KERNELS } from './fluid/oilDyeCarry';
import { OIL_PHASE_KERNELS } from './fluid/oilPhase';
import { CAPILLARY_KERNELS } from './fluid/capillary';
import { CAP_FACE_KERNELS } from './fluid/capFace';
import { DYE_KERNELS } from './fluid/dye';
import { MARBLING_KERNELS } from './marbling';
import { GRID_FILTER_KERNELS } from './fluid/gridFilter';
import { REACTION_KERNELS } from './fluid/reactions';
import { FIELD_KERNELS } from './fluid/fields';
import { SEAL_KERNELS } from './fluid/seal';
import { AIR_EDGE_WGSL_KERNELS } from './fluid/airEdge';
import { STIR_KERNELS } from './fluid/stir';
import { CARRY_CLOSE_KERNELS } from './fluid/carryClose';
import { OUZO_KERNELS } from './fluid/ouzo';
import { ALCOHOL_KERNELS } from './fluid/alcohol';
import { GARDEN_KERNELS } from './fluid/garden';
import { WET_KERNELS } from './fluid/wet';
import { LAYER_KERNELS } from './fluid/layer';
import { FILM_DRAIN_KERNELS } from './fluid/filmDrain';
import { FOAM_GAS_KERNELS } from './fluid/foamGas';
import { TROUGH_BEAD_KERNELS } from './fluid/bead';
import { SPLIT_KERNELS, monomorph } from './fluid/split';
import { CARRY_CLAMPED, HELD_DONOR_ANY, HELD_DONOR_LIQUID, HELD_KEPT, HELD_WGSL, heldOutflow, heldWith, keptFaces, pressedFaces } from './fluid/held';
import { HEAD, NOISE_WGSL, PACKED, PREBUILT_FACE, THIN_FACE, W, prebuiltFaces } from './fluid/shared';
import { thinGapKernels } from './thinGap';
import { LIQUID_LEAST, airDonorFns, airHalfStored, airLiquidAt, airMixed, airTileWgsl } from './fluid/airCarry';
import { AIR_LEVELS } from './fluid/airLevels';
import { AIR_GIVE_KEPT } from './fluid/airGiveKept';
import { airDonorStart, airDonorStep } from './fluid/airDonor';
import { filmKernels } from './film';
import { filmArmsKernels } from './filmArms';
import { slumpKernels } from './slump';
export { SIM_STRUCT, NOISE_WGSL } from './fluid/shared';
export { RIM_SAMPLES, FILM_REACH, FILM_DECAY } from './fluid/capillary';

/**
 * The kernels. Bindings are always: 0 the Sim, 1 the Args, then the textures
 * a pass reads, then the one it writes, then a sampler if it needs one.
 */
export const KERNELS: Record<string, string> = {
  ...SPLAT_KERNELS,
  ...MIX_POUR_KERNELS,
  ...GAP_KERNELS,
  ...PHASE_KERNELS,
  ...DROP_DYE_KERNELS,
  ...PHASE_FORCE_KERNELS,
  ...LABYRINTH_KERNELS,
  ...PRESSURE_KERNELS,
  ...MG_TAIL_KERNELS,
  ...CARRY_KERNELS,
  ...FORCE_KERNELS,
  // Before OIL_KERNELS so soapheap.mjs's frozen old oil.ts fixture still
  // overrides marangoniFlux during its line-4 control run.
  ...MARANGONI_KERNELS,
  ...OIL_KERNELS,
  ...OIL_DYE_CARRY_KERNELS,
  ...OIL_PHASE_KERNELS,
  ...CAPILLARY_KERNELS,
  ...CAP_FACE_KERNELS,
  ...DYE_KERNELS,
  ...MARBLING_KERNELS,
  ...GRID_FILTER_KERNELS,
  ...REACTION_KERNELS,
  ...FIELD_KERNELS,
  // A standing plate's weight inside a sealed bottle (PLAN 27f-9): see wgsl/fluid/seal.ts.
  ...SEAL_KERNELS,
  // The air edge in the thin-gap solve (PLAN 38r-16): see wgsl/fluid/airEdge.ts.
  ...AIR_EDGE_WGSL_KERNELS,
  // Turbulence on the thin gap as the closed dish's stir (PLAN 18a-25): see wgsl/fluid/stir.ts.
  ...STIR_KERNELS,
  ...CARRY_CLOSE_KERNELS,
  // Anise oil out of solution where its alcohol is watered down (PLAN 48s): see wgsl/fluid/ouzo.ts.
  ...OUZO_KERNELS,
  // Alcohol on the surface: its evaporation and the tension it leaves (PLAN 42n-1): see wgsl/fluid/alcohol.ts.
  ...ALCOHOL_KERNELS,
  // A metal salt in water glass grows a solid the flow goes round (PLAN 48t): see wgsl/fluid/garden.ts.
  ...GARDEN_KERNELS,
  // Clear carrier wetting/drying, Harkins oil spreading, and pairwise Flory-Huggins phases (RM-D, RM-F): see wgsl/fluid/wet.ts.
  ...WET_KERNELS,
  // The Marangoni drop on a layer of finite depth (PLAN 47g): see wgsl/fluid/layer.ts.
  ...LAYER_KERNELS,
  // Reynolds film drainage clock for touching oil drops (PLAN 47z-3 / 28k-2): see wgsl/fluid/filmDrain.ts.
  ...FILM_DRAIN_KERNELS,
  // A foam's gas through its films (Foam Coarsening, PLAN 53-21).
  ...FOAM_GAS_KERNELS,
  ...TROUGH_BEAD_KERNELS,
  // The dye's two liquids' shares through the faces in one pass (PLAN 38w-33): see wgsl/fluid/split.ts.
  ...SPLIT_KERNELS,
  // The plate as a Hele-Shaw cell (PLAN §18a): see wgsl/thinGap.ts.
  ...thinGapKernels(HEAD, W, NOISE_WGSL),
  // A clear film that tears (PLAN §20b): see wgsl/film.ts.
  ...filmKernels(HEAD, W),
  // The same film fed as a spiral galaxy (PLAN 59-60): see wgsl/filmArms.ts.
  ...filmArmsKernels(HEAD, W),
  // A drop of ink slumps under its own weight (PLAN 18m): see wgsl/slump.ts.
  ...slumpKernels(HEAD, W),
};

/*
  The carries that run in substeps on a thin gap (carryPlan): the same
  kernels, reading what share of the step each substep is from the plan's
  buffer, bound after everything they already take.
*/
function substepped(name: string): string {
  const src = KERNELS[name];
  const bound = '@group(0) @binding(5) var<storage, read> pr: array<f32>;';
  const moved = 'A.b.y * f32(n)';
  if (!src.includes(bound) || src.split(moved).length !== 2) throw new Error(`${name} cannot be substepped: its pressure binding or its one displacement moved`);
  return src
    .replace(bound, `${bound}\n@group(0) @binding(6) var<storage, read> sub: array<f32>;`)
    .replace(moved, 'A.b.y * sub[0] * f32(n)');
}

/*
  The same carries on a thin gap, through the faces the thin solve made
  conserve liquid (THIN_FACE) in place of faces rebuilt from the cells'
  velocities: the pressure's slot holds the solve's faces (`flow`, PLAN
  18a-8), and the gap and the mobility follow everything the kernel already
  takes. A.b.w is the rest gap.
*/
function thinFaced(src: string, name: string): string {
  const block = /  let t = vec2i\(e\.y, e\.x\);\n[^]*?  let ve = [^\n]*\n/;
  const last = Math.max(...[...src.matchAll(/@binding\((\d+)\)/g)].map((m) => Number(m[1])));
  const at = src.indexOf('fn flux(');
  if (!block.test(src) || at < 0 || !src.includes('var vel: texture_2d<f32>;') || !src.includes('var<storage, read> pr: array<f32>;')) {
    throw new Error(`${name} cannot take the thin solve's faces: its face velocity, its flux or its bindings moved`);
  }
  const bindings = `@group(0) @binding(${last + 1}) var sq: texture_2d<f32>;\n@group(0) @binding(${last + 2}) var<storage, read> mob: array<f32>;\n`;
  const withFace = src.slice(0, at) + `${THIN_FACE}\n` + src.slice(at);
  return withFace
    .replace('var<storage, read> pr: array<f32>;', 'var<storage, read> flow: array<vec4f>;')
    // The packed pressure's reader goes with it: what still asks a cell's P (the oil's lip) reads the faces' copy (tfP).
    .replace(PACKED, '')
    .replace(/packedAt\(([^,()]+), ([^,()]+), n\)/g, 'tfP(vec2i($1, $2), n)')
    .replace(block, '  let ve = thinFaceVel(a, e, n);\n')
    .replace(new RegExp(`(@group\\(0\\) @binding\\(${last}\\)[^\\n]*\\n)`), `$1${bindings}`);
}
/*
  bodyAdvect with the corner's transverse share (ACROSS in wgsl/fluid/carry.ts,
  PLAN 18a-8): the donor's colour carried along the face as well as across it
  in the half step it crosses, so the carry spreads colour the same whichever
  way the flow crosses the grid (`npm run gridiso`). For the thin gap's
  carries; the old plate's bodyAdvect keeps its unsplit faces.
*/
function cornered(src: string, name: string): string {
  const outA = '    return c * (mx(a, n) + 0.5 * (1.0 - c) * s);';
  const outB = '  return c * (mx(b, n) - 0.5 * (1.0 + c) * s);';
  const k = '  let c = clamp(ve * k, -0.45, 0.45);';
  const at = src.indexOf('fn flux(');
  if (src.split(outA).length !== 2 || src.split(outB).length !== 2 || !src.includes(k) || at < 0) {
    throw new Error(`${name} cannot take the corner's share: its upwind values or its Courant number moved`);
  }
  return (src.slice(0, at) + `${ACROSS}\n` + src.slice(at))
    .replace(k, `${k}\n  let side = vec2i(e.y, e.x);`)
    .replace(outA, '    return c * (mx(a, n) + 0.5 * (1.0 - c) * s - across(a, side, k, n));')
    .replace(outB, '  return c * (mx(b, n) - 0.5 * (1.0 + c) * s - across(b, side, k, n));');
}

/*
  The carries of what the liquid holds, with the air in the cell taking room
  from the liquid (PLAN 15g-8b): each face carries the donor cell's amount per
  unit of *liquid* in it, not per unit of cell.

  What the colour is: an amount per unit of plate, h·C, with C what a unit of
  liquid holds. Where a bubble stands, part of the cell's depth is air, so
  the liquid in it is h·(1 − a) and the amount h·(1 − a)·C, and what a face
  carries out of it is C times the liquid crossing, the amount over the
  cell's liquid. The thin solve's flow is that liquid: the air arriving is a
  source in it (hsDivergence), so the liquid a bubble stands on leaves its
  cells across their faces, and the liquid round the bubble, which the
  source pushes outward and which has no air in it, moves on as one
  incompressible sheet, every amount kept, no ring piled at the rim.

  Divided by the cell rather than the liquid, a cell the air was filling
  kept the share it had left a step, then that share of what was left, and
  so on: a cell covered in four steps kept a third of its colour, and one
  covered in one step of K substeps e⁻¹ of it. What the multiply after it
  (airExclude) then deleted was that third, and what the CPU painted back
  round the rim (a ring laid by the simulation's CPU half, since removed)
  was its copy in a mirror frames old.
  Divided by the liquid, a cell the air fills empties exactly as it fills.

  The air is the step's own, the field before it and after it (air.prev and
  air.field), at the share of the step done before this substep: the plan's
  share times the substep's index for the planned carries, or the fraction
  itself in the maze's sixths. A.a.y is how much of the cell the air takes
  (bubbleClear, which scales the air's source in hsDivergence too), 0 for a
  carry the air does not touch, which reads a liquid of exactly 1 and takes
  the plain carry. Where either cell of a face has air the face is first
  order: a near-empty cell's slope points out to the full liquid past the
  rim, and the bound below needs to know exactly what a face brings.

  A donor with air in it hands on its liquid mixed with what comes in. The
  liquid runs through cells the air is filling or leaving: a whole bubble's
  middle leaves through the cells round it, which are emptying too, and a
  popped one's hole fills from its rim inward. (It ran through a standing
  bubble too, from a moving one's front to its back, until the solve gave
  standing air no mobility: PLAN 15g-8d, hsPrep's standingLiquid.) In a substep more liquid then crosses a
  cell than it holds, and the plain donor, all it holds over its liquid,
  either hands on more than it has (the floor made 18% more colour than a
  pool had, under a bubble drifting across it, the lab) or, capped at what
  it holds, keeps what came in (a whole bubble kept 10% of its colour under
  it). So a cell hands on C = (its amount + what comes in) / room, room its
  liquid and all the liquid coming in, or all going out where that is more:
  never more than it holds and receives, so nothing is made and nothing
  floored, every amount kept.

  What comes in it counts at what each neighbour hands on, and that is the
  same sum one cell further on: C_a = give_a (m_a + the sum over a's inflows
  of in_k C_k), one equation a cell, all of them joined as far as the liquid
  runs through the air in a substep, which is the bubble's width. That is
  solved in its own passes before each carry (airDonor.ts, which says how),
  from airGive's 1/room and the shares each cell's faces bring in, and the
  carry reads C. Each turn of the solve only adds, so wherever it stops a
  cell has been handed no colour it did not receive.

  It used to be counted two cells deep: a neighbour with air at what it
  holds mixed with what its own neighbours hold. That is the same solve
  stopped after two turns, short by whatever came from further in, and the
  shortfall stayed where it was: the wide bubble (radius 0.08) kept 3.4% of
  the pool's colour under it, a patch (airShed) handed the dry core's
  leftover to the rim afterwards, so thirty steps after a pop the hole was
  at 53% of the pool in places beside a rim at 109%, and the ring a
  shrinking bubble freed came back 4% pale. Solved as deep as the bubble is
  wide it keeps 0.2%, the popped hole reads 97% to 100.5%, the freed ring
  100.1% to 100.8%, and the patch is gone (PLAN 15g-8f, 38h-16b, the lab at
  128 squared, `npm run bubbleair`). Every total kept both ways.

  Counting what comes in at all it holds over its liquid instead kept 0.3%
  under a whole bubble but made 17% under a moving one, where the floor
  cells' concentrations run high. LIQUID_LEAST, the liquid a cell all air
  still holds (the film wetting the glass), only keeps a room from nothing
  now: nothing divides by it.
*/
// LIQUID_LEAST and liquidAt (airLiquidAt) live in wgsl/fluid/airCarry.ts, which the oil's mix carry shares (PLAN 15g-8e).
/** The shares of a cell crossing its faces this substep, for airGive. */
function airFaceShares(share: string): string {
  return `fn airFaceC(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return 0.0; }
  return clamp(thinFaceVel(a, e, n) * A.b.y * ${share} * f32(n), -0.45, 0.45);
}
// The share of a cell crossing each of a's faces this substep, outward
// positive: east, west, north, south.
fn airFaces(a: vec2i, n: i32) -> vec4f {
  let x = vec2i(1, 0);
  let y = vec2i(0, 1);
  return vec4f(airFaceC(a, x, n), -airFaceC(a - x, x, n), airFaceC(a, y, n), -airFaceC(a - y, y, n));
}
`;
}
function airLiquid(src: string, name: string, frac: string): string {
  const last = Math.max(...[...src.matchAll(/@binding\((\d+)\)/g)].map((m) => Number(m[1])));
  // The upwind values, with the corner's transverse share where the carry has one (ACROSS, PLAN 18a-8).
  const outA = /return c \* \((mx\(((?:t, )?)a, n\)) \+ 0\.5 \* \(1\.0 - c\) \* s( - across\w*\([^)]*\))?\);/;
  const outB = /return c \* \((mx\((?:t, )?b, n\)) - 0\.5 \* \(1\.0 \+ c\) \* s( - across\w*\([^)]*\))?\);/;
  const at = src.indexOf('fn flux(');
  const nLine = '  let p = vec2i(id.xy);\n  let n = i32(S.n);';
  const heldLine = '  if (!heldDonor(d, n)) { return f; }';
  if (!outA.test(src) || !outB.test(src) || at < 0 || src.split('fn flux(').length !== 2 || src.split(nLine).length !== 2 || !src.includes(heldLine)) {
    throw new Error(`${name} cannot take the air's room: its upwind values, its flux, its heldDonor or its main moved`);
  }
  // The pair carry reads either of its two textures through one mx(t, …).
  const t = src.match(outA)![2];
  // A texture for the pair; the split carry's share index (wgsl/fluid/split.ts), whatever type its mx takes.
  const type = src.match(/fn mx\(t: ([^,]+),/)?.[1] ?? 'texture_2d<f32>';
  const kind = !t ? 'plain' : type.startsWith('texture') ? 'pair' : 'split';
  const d = kind === 'pair' ? 'don, ' : t;
  const liquid = `@group(0) @binding(${last + 1}) var airWas: texture_2d<f32>;
@group(0) @binding(${last + 2}) var airNow: texture_2d<f32>;
@group(0) @binding(${last + 3}) var airDon: texture_2d<f32>;
${t ? `@group(0) @binding(${last + 4}) var airDon2: texture_2d<f32>;` : ''}
${airTileWgsl(last + (t ? 5 : 4))}
var<private> tileAir: bool;
${airLiquidAt(frac)}
${airDonorFns(kind)}
`;
  // A held carry's donor with air in it keeps the air's own bound (wgsl/fluid/held.ts).
  const carry = (src.slice(0, at) + liquid + src.slice(at))
    .replace(HELD_DONOR_ANY, HELD_DONOR_LIQUID)
    .replace(nLine, `${nLine}\n  tileAir = airTileOn(p, n);`)
    .replaceAll(heldLine, '  if (tileAir && !heldDonor(d, n)) { return f; }')
    .replace(outA, `if (!tileAir) { return c * ($1 + 0.5 * (1.0 - c) * s$3); }
    let la = liquidAt(a, n);
    let lb = liquidAt(b, n);
    if (la >= 1.0 && lb >= 1.0) { return c * ($1 + 0.5 * (1.0 - c) * s$3); }
    if (la >= 1.0) { return c * $1; }
    return c * airDonor(${d}a, n);`)
    .replace(outB, `if (!tileAir) { return c * ($1 - 0.5 * (1.0 + c) * s$2); }
  let la = liquidAt(a, n);
  let lb = liquidAt(b, n);
  if (la >= 1.0 && lb >= 1.0) { return c * ($1 - 0.5 * (1.0 + c) * s$2); }
  if (lb >= 1.0) { return c * $1; }
  return c * airDonor(${d}b, n);`);
  return kind === 'pair' ? pairDonors(carry, name) : carry;
}
/**
 * The pair carry's one flux serves both of its textures, so each call hands it the donor solved
 * for the texture it reads (wgsl/fluid/airDonor.ts).
 */
function pairDonors(src: string, name: string): string {
  const T = 'texture_2d<f32>';
  let out = src;
  for (const [from, to] of [
    [`fn flux(t: ${T}, `, `fn flux(t: ${T}, don: ${T}, `],
    [`fn held(t: ${T}, `, `fn held(t: ${T}, don: ${T}, `],
    ['flux(t, a, e, c, n)', 'flux(t, don, a, e, c, n)'],
    ['held(src, ', 'held(src, airDon, '],
    ['held(src2, ', 'held(src2, airDon2, '],
  ]) {
    if (!out.includes(from)) { throw new Error(`${name} cannot take the pair's donors: ${from} moved`); }
    out = out.replaceAll(from, to);
  }
  return out;
}
/*
  airGive: one over what a cell with air in it divides its liquid's amount
  among this substep, its liquid and all that comes in, or all that goes out
  where that is more (the comment above airLiquid). 1 where the cell has no
  air. Run before each substep of an amount's carry while there is air on
  the plate, so a carry reads its neighbours' without rebuilding their faces.
  A cell with no air writes its held share instead, one over its summed
  outflow where that is past 1 (PLAN 19ak-38d-2e), the sum its carry holds
  its faces by: in the planned carries the kept one (.w, carryCourant's, or
  carryClamped's past the clamp), in the maze's sixths what its faces carry
  this sixth, as the clamp leaves them (PLAN 19ak-38d-2f, 2g). Both kernels
  read the step's kept faces (PREBUILT_FACE): the maze's sixths now do too.
*/
function airGiveKernel(planned: boolean): string {
  const sub = planned ? '@group(0) @binding(5) var<storage, read> sub: array<f32>;\n' : '';
  const b = planned ? 6 : 5;
  return `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var give: texture_storage_2d<r32float, write>;
@group(0) @binding(4) var<storage, read> flow: array<vec4f>;
${sub}@group(0) @binding(${b}) var sq: texture_2d<f32>;
@group(0) @binding(${b + 1}) var<storage, read> mob: array<f32>;
@group(0) @binding(${b + 2}) var airWas: texture_2d<f32>;
@group(0) @binding(${b + 3}) var airNow: texture_2d<f32>;
@group(0) @binding(${b + 4}) var inflow: texture_storage_2d<rgba32float, write>;
${airTileWgsl(b + 5)}
${PREBUILT_FACE}
${airLiquidAt(planned ? 'A.a.x * sub[0]' : 'A.a.x')}
${airFaceShares(planned ? 'sub[0]' : '1.0')}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  if (!airTileOn(p, n)) { return; }
  let l = liquidAt(p, n);
  let o = airFaces(p, n);
  let out = dot(max(o, vec4f(0.0)), vec4f(1.0));
  let room = max(l + dot(max(-o, vec4f(0.0)), vec4f(1.0)), out);
  /*
    A cell with no air hands on all it holds at first order, or, where its
    faces together carry more than it holds, its share of it (heldWith in
    wgsl/fluid/held.ts, PLAN 19ak-38d-2e, 2g): what the carry's held faces
    bring a cell with air, so its neighbours count that and not more.
  */
  let full = 1.0 / max(${planned ? 'flow[p.x + p.y * n].w * (A.b.y * sub[0] * f32(n))' : 'out'}, 1.0);
  textureStore(give, p, vec4f(select(1.0 / room, full, l >= 1.0), 0.0, 0.0, 1.0));
  textureStore(inflow, p, max(-o, vec4f(0.0)));
}`;
}
KERNELS.airGiveSub = airGiveKernel(true);
KERNELS.airGiveThin = airGiveKernel(false);
// What a cell with air hands on, solved as deep as the bubble needs before each carry (wgsl/fluid/airDonor.ts).
KERNELS.airDonorStart = airDonorStart(false);
KERNELS.airDonorStartSplit = airDonorStart(true);
KERNELS.airDonorSub = airDonorStep(true, false);
KERNELS.airDonorSubSplit = airDonorStep(true, true);
KERNELS.airDonorThin = airDonorStep(false, false);
KERNELS.bodyAdvectSub = heldOutflow(prebuiltFaces(cornered(thinFaced(substepped('bodyAdvect'), 'bodyAdvectSub'), 'bodyAdvectSub'), 'bodyAdvectSub'), 'bodyAdvectSub');
/*
  Each carry of amounts twice: as it was, which every step with no air on
  the plate runs, and taking the air (the Air kernels, airCarry in
  fluid/passes.ts). One kernel for both, its air reads skipped by a uniform,
  ran the colour's carry at twice to four times the time under SwiftShader
  with no bubble on the plate (`npm run thick`'s timing, 156 → 632 ms).
*/
KERNELS.bodyAdvectSubAir = airLiquid(KERNELS.bodyAdvectSub, 'bodyAdvectSubAir', 'A.a.x * sub[0]');

/*
  The colour and the poured liquids' species carried together (PLAN 18d-11a):
  bodyAdvectSub, the same fluxes through the same faces, for two fields in one
  pass. The species rides exactly the flow the colour rides (fluid.ts, the
  species' stage), and carried on its own it cost as much as the colour's own
  carry: read on CI's Mac at 768² in fifteen substeps, 12.36 ms a step against
  12.28 (`npm run thick`). Twice the bytes (it is rgba32f, the colour half
  floats) and the same time, so what each carry pays for is not its field but
  the face: thinFaceVel reads the velocity, the gap and the mobility on both
  sides and the solve's P across three faces, a dozen loads for every one of
  the four faces of every cell, in every substep, before a single amount
  moves. Here each face's Courant number is found once and moves both fields.

  Nothing about either carry changes: the same expression in the same order
  for the Courant number, the same limiter, the same floor, each field into
  its own format (the colour's DYE_FORMAT, the species' rgba32float). `npm
  run thick` carries a stirred plate both ways and asks for the same fields.
*/
KERNELS.bodyAdvectPairSub = `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(5) var<storage, read> flow: array<vec4f>;
@group(0) @binding(6) var<storage, read> sub: array<f32>;
@group(0) @binding(7) var sq: texture_2d<f32>;
@group(0) @binding(8) var<storage, read> mob: array<f32>;
@group(0) @binding(9) var src2: texture_2d<f32>;
@group(0) @binding(10) var dst2: texture_storage_2d<rgba32float, write>;
${PREBUILT_FACE}
fn mm(a: vec4f, b: vec4f) -> vec4f {
  let l = min(min(2.0 * abs(a), 2.0 * abs(b)), 0.5 * abs(a + b));
  return select(vec4f(0.0), sign(a) * l, a * b > vec4f(0.0));
}
// The share of a cell crossing the face a → a + e this substep; nothing through the grid's wall.
fn courant(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return 0.0; }
  let ve = thinFaceVel(a, e, n);
  return clamp(ve * A.b.y * sub[0] * f32(n), -0.45, 0.45);
}
fn mx(t: texture_2d<f32>, p: vec2i, n: i32) -> vec4f { return textureLoad(t, clamp(p, vec2i(0), vec2i(n - 1)), 0); }
// The corner's transverse share of the donor d (ACROSS in wgsl/fluid/carry.ts, PLAN 18a-8).
fn acrossPair(t: texture_2d<f32>, d: vec2i, side: vec2i, n: i32) -> vec4f {
  let ct = clamp(dot(textureLoad(vel, d, 0).xy, vec2f(side)) * A.b.y * sub[0] * f32(n), -0.45, 0.45);
  let dl = mx(t, d, n) - mx(t, d - side, n);
  let dr = mx(t, d + side, n) - mx(t, d, n);
  return 0.5 * ct * mm(dl, dr);
}
// bodyAdvect's flux, upwind and PPM-limited, for a face whose Courant number is c.
fn ppm(t: texture_2d<f32>, d: vec2i, e: vec2i, qm1: vec4f, q0: vec4f, qp1: vec4f, s: vec4f, dir: f32, cAbs: f32, n: i32) -> vec4f {
  if (all(s == vec4f(0.0))) { return vec4f(0.0); }
  let qm2 = mx(t, d - 2 * e, n);
  let qp2 = mx(t, d + 2 * e, n);
  let sm1 = mm(qm1 - qm2, q0 - qm1);
  let sp1 = mm(qp1 - q0, qp2 - qp1);
  var qL = 0.5 * (qm1 + q0) - (1.0 / 6.0) * (s - sm1);
  var qR = 0.5 * (q0 + qp1) - (1.0 / 6.0) * (sp1 - s);
  var dq = qR - qL;
  var q6 = 6.0 * (q0 - 0.5 * (qL + qR));
  let dq2 = dq * dq;
  let overL = dq * q6 > dq2;
  let overR = !overL & (-dq * q6 > dq2);
  qL = select(qL, 3.0 * q0 - 2.0 * qR, overL);
  qR = select(qR, 3.0 * q0 - 2.0 * qL, overR);
  dq = qR - qL;
  q6 = 6.0 * (q0 - 0.5 * (qL + qR));
  let eff = dq + dir * ((2.0 * cAbs - 1.0) / 3.0) * q6;
  let mono = ((qR - q0) * (q0 - qL) > vec4f(0.0)) & (s != vec4f(0.0));
  return select(vec4f(0.0), eff, mono);
}
fn flux(t: texture_2d<f32>, a: vec2i, e: vec2i, c: f32, n: i32) -> vec4f {
  let b = a + e;
  let side = vec2i(e.y, e.x);
  if (c >= 0.0) {
    var sp: vec4f;
    {
      let s = mm(mx(t, a, n) - mx(t, a - e, n), mx(t, b, n) - mx(t, a, n));
      sp = ppm(t, a, e, mx(t, a - e, n), mx(t, a, n), mx(t, b, n), s, 1.0, c, n);
    }
    let s = sp;
    return c * (mx(t, a, n) + 0.5 * (1.0 - c) * s - acrossPair(t, a, side, n));
  }
  var sp: vec4f;
  {
    let s = mm(mx(t, b, n) - mx(t, a, n), mx(t, b + e, n) - mx(t, b, n));
    sp = ppm(t, b, e, mx(t, a, n), mx(t, b, n), mx(t, b + e, n), s, -1.0, -c, n);
  }
  let s = sp;
  return c * (mx(t, b, n) - 0.5 * (1.0 + c) * s - acrossPair(t, b, side, n));
}
// A face's flux held to its donor's share, o its donor's outShare (HELD_WGSL in wgsl/fluid/held.ts, PLAN 19ak-38d-2e).
fn held(t: texture_2d<f32>, a: vec2i, e: vec2i, c: f32, o: f32, n: i32) -> vec4f {
  let f = flux(t, a, e, c, n);
  let d = select(a + e, a, c >= 0.0);
  if (!heldDonor(d, n)) { return f; }
  return heldTo(f, mx(t, d, n), c, o);
}
${HELD_WGSL}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let x = vec2i(1, 0);
  let y = vec2i(0, 1);
  let ce = courant(p, x, n);
  let cw = courant(p - x, x, n);
  let cn = courant(p, y, n);
  let cs = courant(p - y, y, n);
  // Each face's donor's outShare once, for both fields.
  let oe = donorOut(p, x, ce, n);
  let ow = donorOut(p - x, x, cw, n);
  let on = donorOut(p, y, cn, n);
  let os = donorOut(p - y, y, cs, n);
  let d = held(src, p, x, ce, oe, n) - held(src, p - x, x, cw, ow, n) + held(src, p, y, cn, on, n) - held(src, p - y, y, cs, os, n);
  textureStore(dst, p, max(textureLoad(src, p, 0) - d, vec4f(0.0)));
  let d2 = held(src2, p, x, ce, oe, n) - held(src2, p - x, x, cw, ow, n) + held(src2, p, y, cn, on, n) - held(src2, p - y, y, cs, os, n);
  textureStore(dst2, p, max(textureLoad(src2, p, 0) - d2, vec4f(0.0)));
}`;
KERNELS.bodyAdvectPairSubAir = airLiquid(KERNELS.bodyAdvectPairSub, 'bodyAdvectPairSubAir', 'A.a.x * sub[0]');
/*
  The oil's share carried as a volume under a moving glass (PLAN 38w-37).

  What was reported: under Beat Squeeze 1, Lava Pop's oil in the middle third
  drifted steadily outward and had not settled after 20 s (65.8 -> 62.5%,
  losing 1.6 points in the last 10 s, `SECS=20 node scripts/classichand.mjs
  --hand=look --oil`), whereas under Plate Rock alone it held (65.9 -> 65.8%).

  Why: mix.r is the oil's volume fraction of the column (0..1), not an amount
  per unit plate area as dye is, yet mixAdvectSub carried it by area
  (c_new = c - div(u c) dt) while hsDivergence satisfies div(h u) = -dh/dt.
  On each downstroke of the rigid glass, div(u) > 0 diluted c inside every
  oil body (1.0 -> ~0.83 at step 9 of one kick, halving body cells 11,758 ->
  6,849 and doubling interface cells 4,216 -> 12,384); on the lift, Cahn-
  Hilliard, Film Hold and advection across the smeared profile failed to
  return the oil symmetrically, growing haze (512 -> 25,469 cells over 20 s)
  and pumping oil outward. Carrying mix.r by volume across each substep
  (c_new = (c h_t0 - div(h u c) dt) / h_t1, matching phaseAdvect in phase.ts)
  keeps c = 1 inside every body throughout the squeeze and settles the dish.

  And past the rim the column is the liquid there, not the gap (PLAN
  47p-7c-2w-d-3e). The thin solve holds the cells past the open rim (and
  the grid's edge rows, pastOpenRim) at the air's pressure, p = 0, and asks
  no continuity of them: what a press drives out over the rim stops there,
  as the bead a real cover glass squeezes out stands at its edge, and comes
  back when the glass lifts. The water's flux into such a cell is not the
  gap's change, so dividing the oil's volume by the gap packed the column
  past full. Measured (Classic's dish at 256², its glass kicked every step,
  scratch troughprobe, as `npm run oilkept` lays it): inside the dish the
  share stood at most 1.3% over full under the press (the solve's own
  residual, one V-cycle) and 0.2% once it settled, but in the trough's
  strip it packed to 3.95 within a third of a second, and one cell inside
  to 1.64, where the lift carried the packed share back in as more oil
  than liquid; with the whole plate laid as oil (every share 1, so any
  move off 1 is the water and the gap disagreeing) the cells deep inside
  kept 1 within 0.35% while the strip packed to the old guard's 8 in five
  steps and cut 1.3% of the oil away.

  So a trough cell keeps its bead: the liquid stood past its gap, in rest
  gaps, in mixGap's second third, and the oil in it in the last third. Its
  column is the gap and the bead, the water's own flux through its faces
  (the oil's faces with a share of 1, wFlux) changes the column, and the
  oil's share is all its oil over that column, mixed: c₁ = (c₀·h₀ + B₀ −
  div(h u c)Δt) / L₁, L₁ = h₀ + E₀ − div(h u)Δt, the bead E₁ = L₁ − h₁
  holding B₁ = c₁·E₁ of it. Where the lift draws back more than the bead
  held, the trough's own water (p = 0 is a reservoir) fills the column to
  the gap: L₁ = h₁, the oil kept. The bead's oil is kept apart from the
  share because every other pass of the mix (the packing relaxation,
  Cahn–Hilliard) moves the share as a share of the gap, which keeps Σ c·h;
  with the share standing for the bead too, Cahn–Hilliard in the trough
  added 0.3% of the oil in a third of a second (and with it held still
  there, its faces with the dish's edge rows took 0.12% away). So the
  oil's volume is Σ c·h + B, which checks read (lab.mixBead), and the
  share in the trough is the oil's share of what stands there, never past
  full. Inside the dish nothing changes: the column is the gap, as the
  solve makes it.

  Only an open dish has a trough (PLAN 19ak-63 d). A sealed bottle (Lava
  Lamp's, A.a.x as lipShare reads it) has a wall where the dish has its lip,
  nothing stands past it and no oil crosses it, so no cell of it keeps a
  bead. With the bead taken there too, Lava Lamp's cold wax lying on the
  bottle's floor was destroyed: `npm run lavacycle`'s control with the warm
  floor taken out held Σc 1094.5 to the cell for 10 s at 16581a7 and fell
  to 1005.7 at a42afb7 (#1569, this bead), the whole grid's Σc with it (none
  outside the bottle, none below zero), so the check threw "oil lost from
  the plate" from 12-13 on, on every Mac and in the cloud. With the bead
  kept to the open dish it holds 1094.5 again.
*/
function mixVolumed(src: string): string {
  return src
    .replace('@group(0) @binding(8) var<storage, read> mob: array<f32>;',
      `@group(0) @binding(8) var<storage, read> mob: array<f32>;
@group(0) @binding(9) var<storage, read_write> mixGap: array<f32>;
fn mixGapAt(q: vec2i, n: i32, t: f32) -> f32 {
  let qc = clamp(q, vec2i(0), vec2i(n - 1));
  return mix(max(mixGap[qc.x + qc.y * n], 0.004), max(textureLoad(sq, qc, 0).r, 0.004), t) / A.b.w;
}
// The liquid's own flux through the face a → a + e this substep, in rest gaps: the oil's with a share of 1.
fn wFlux(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return 0.0; }
  let ve = thinFaceVel(a, e, n);
  let hf0 = 0.5 * (mixGapAt(a, n, A.a.y * sub[0]) + mixGapAt(b, n, A.a.y * sub[0]));
  let hf1 = 0.5 * (tfGap(a) + tfGap(b));
  return hf0 * clamp(ve * A.b.y * sub[0] * f32(n) * hf1 / hf0, -0.45, 0.45);
}`)
    /*
      The lip's share of the oil's flux out over the open rim (thinFace.ts;
      PLAN 18g-8e) on a face with no oil drive of its own (rimOilFlux below
      takes the faces that have one: here the dish cell is the air's). The
      solve opened s_o of the face to the oil (the mobility's fourth N²) and
      shut b of it (hsRim), so of the volume crossing φ = s_o/(1 − b) is oil,
      and the carry, which moves c of it, is given φ / c. Read from the same
      shares the solve used, so the two never disagree by a step. Without the
      second N² (a plate that has not built it) the lip passes s, as before.
    */
    .replace(/fn lipNet\(d: vec2i, n: i32\) -> f32 \{[^\n]*\}/, `fn lipNet(d: vec2i, n: i32) -> f32 {
  let nn = n * n;
  if (arrayLength(&mob) < u32(2 * nn)) { return sub[31]; }
  let c = clamp(mx(d, n).r, 0.0, 1.0);
  let k = d.x + d.y * n;
  let b = clamp(mob[nn + k], 0.0, 1.0);
  let so = select(c - b, mob[3 * nn + k], arrayLength(&mob) >= u32(4 * nn));
  let phi = clamp(so / max(1.0 - b, 1e-6), 0.0, 1.0);
  return clamp(phi / max(c, 1e-6), 0.0, 2.0);
}
fn lipIn(d: vec2i, t: vec2i, n: i32) -> f32 {
  let nn = n * n;
  if (arrayLength(&mob) < u32(2 * nn)) { return 1.0; }
  let k = d.x + d.y * n;
  let b = clamp(mob[nn + k], 0.0, 1.0);
  let so = select(clamp(mx(d, n).r, 0.0, 1.0) - b, mob[3 * nn + k], arrayLength(&mob) >= u32(4 * nn));
  let phi = clamp(so / max(1.0 - b, 1e-6), 0.0, 1.0);
  return clamp(phi / max(clamp(mx(t, n).r, 0.0, 1.0), 1e-6), 0.0, 1.0);
}`)
    /*
      And back in over the rim (PLAN 18g-8e). The solve shut the oil's share
      of the face both ways, so what comes in through a shut share is the
      trough's water: the oil it carries in is the open share's oil,
      φ = s_o/(1 − b) of the volume, at most the
      trough's own c (the carry moves the trough's c of it, so it is given
      φ / c_t). Shut (s_o = 0) or a cell of water beside a trough bead (c = 0),
      none comes in. Before, every inflowing face carried the trough's whole
      oil: \`npm run rimhold\` on Metal at 7f0de9e, a lens on the diagonal
      under the standard glass (past what its edge holds) was squeezed to
      95.2% in its first second and then took it all back from the trough,
      100.1% at six seconds, and under the light glass, its edge shut
      throughout, it rose to 100.3% on the trough oil it was laid with.
    */
    .replace('  if ((c >= 0.0) == ra) { return 1.0; }', '  if ((c >= 0.0) == ra) { return lipIn(dish, select(a + e, a, ra), n); }')
    /*
      And out from any oil, as the solve's valve now opens on any (hsPrep, PLAN 18g-8e): a cell
      under half oil drives its thin share out to the oil's edge pressure, so the carry must
      take it, or the solve moves oil the carry leaves behind. Off the thin gap the lip keeps
      its body rule (c ≥ ½, 18g-12).
    */
    .replace('  if (mx(dish, n).r < 0.5) { return 0.0; }', '  if (A.a.z < 0.5 && mx(dish, n).r < 0.5) { return 0.0; }')
    /*
      Counter-current two-phase flux across the open rim (PLAN 18g-8i).
      Since 18g-8e an open rim face has two sub-faces: oil (share s_o, in
      mob[3·nn + d]) driven to e_o = 2σ_o·sinθ/h − P (J = s_o·e_o in
      mob[2·nn + d]) and water (share s_w) at p = 0, the rest b = 1 − s_o − s_w
      shut (mob[nn + d]; hsPrep). When the glass outweighs the oil's edge (e_o < 0) and water is
      drawn back in (p′ < 0), the two phases cross the face in opposite
      directions, so carrying only the face's net velocity vOut moved about a
      third to a half of the oil the solve drove out (128² edge lens by step
      108: 64.272 against 210.417 on Metal, ratio 0.305; 1.06 against 2.15 on
      SwiftShader, ratio 0.49; 3161 of 3167 open face-steps counter-current).

      The face's exact oil velocity out of dish cell d into trough cell t is
        vOil = s_o/(1 − b)·(vOut − vJ) + vJ,  with  vJ = −n·G·J / hf1
      because vOut = ((1 − b)·(star_out + n·G·p′) − n·G·J) / hf1, so this is
        s_o·(star_out + n·G·(p′ − e_o)) / hf1.
      Adding the water sub-face s_w/(1 − b)·(vOut − vJ) recovers vOut
      exactly, so total liquid across the face still matches the solve and the
      trough bead's wFlux. Computed per face from mob (m, b, J) and carryFaces
      (vOut), so a corner cell's two rim faces never mix and a face whose net
      velocity is zero or inward still sends its oil out.

      Scaled to the substep as rFlux is (hf1·disp·sub[0]·n; hf0 cancels) and
      held so neither dish nor trough goes negative: outward oil takes at most
      0.95/nRim of the dish cell's oil per substep (two rim faces on a corner
      cell take at most 0.95 together), and inward oil (only possible when last
      step's valve stayed open as p′ fell below e_o) takes at most min(c_d, c_t)
      of the inward net flux and 0.45 of the trough cell's oil (reading src and
      mixGap's read-only h0 plane so it never races trough writes to mixGap's
      bead planes). Interior faces return immediately with zero extra reads; a
      shut oil valve (s_o = 0 with b > 0) passes none.

      What the solve took for s_o is one number for the whole step, and a
      pressed plate sends oil into the rim's cell between two of the carry's
      substeps (ten cells' worth crosses it in a step of \`npm run oilkept\`).
      So two things are asked of the cell as it stands now. Once its water
      has gone only oil is left to leave, so the oil out is at least the
      volume out less the water still there; without that the cell went on
      paying out water it no longer had and packed to 1.12 of full. And a
      cell past full pays out at its own share and not at 1, as every inner
      face does on the way in (PLAN 19ak-113): a press stands the cells inside
      a per cent or two over full, two inner faces brought oil to the last cell
      before the rim at 1.03 to 1.10 of the liquid crossing, and the rim let it
      out at 1, so the excess stayed and \`npm run oilkept\` read 1.1217 of full
      there. So every bound here is the liquid crossing times the share of the
      cell it comes from, where that is past 1, and both ways, because the
      glass comes back up: let out at its share and drawn back at 1, the liquid
      left its excess in the trough a little more each beat (1.0989 after one
      beat on a dish all of oil, line 6 of \`oilkept\`). Oil reaching a cell
      that had none when the step began (s_o = 0 and b = 0, nothing shut)
      leaves at the share it has.

      The sealed bottle (A.a.x > 0.5) has glass for a rim, and the one line
      that says so stays lipShare's (carry.ts), which gives its faces 0. This
      function first returned 0 for it as well, which moved no oil either way
      but left two locks on one door: \`npm run lavaround\` takes lipShare's
      line out to see that its meter reads a leak, and on Metal the disc then
      lost 0.00% where main lost 13.02%, so the lamp's seal had a check that
      could not fail.

      Pure-oil trough cells (PLAN 53-21m): on Foam Cells (384², Foam
      Coarsening 0) the rim trough's share reached 1.28019 at 1.08 s
      (1.17461 at 0.60 s, 1.15636 at 1.75 s) while every dish cell stayed in
      -0.00029..1.00209. Every cell above 1.01 sat on the 1-cell grid edge
      (x == 383 or y == 383) where OPEN_RIM = 0.5 meets the wall, driven by
      hsOilEdge (disabling it dropped the peak to 0.48843). When water later
      returned from a trough cell that had reached c >= 1.0 (no water left),
      lipIn kept returning 0 (concentrating the bead to 1.2815 at step 36,
      1.333 at step 65); opening inflow above 1.0 dropped the peak to 0.99740
      (0 cells over 1.01). On outflow, superbee/lipNet could also put more oil
      across a rim face than wFlux carried liquid (clamping rf into [0, wf]
      alone lowered the peak to 1.23006). So when ctRaw >= 1.0, inflow carries
      pure oil at the trough's own share (rf = wf·c_t) and outward oil on the counter-current branch is
      capped at max(sOut·wf, 0.0), times the dish cell's share where that is
      past 1. The lipShare fallback keeps 53-21m's same-sign clamp with the
      same bound; the counter-current branch does not when c_t < 1.0, because
      oil can leave while water enters.
    */
    .replace('fn flux(a: vec2i, e: vec2i, n: i32) -> vec3f {', `fn rimOilFlux(a: vec2i, e: vec2i, ve: f32, n: i32, rFlux: f32, lipC: f32) -> f32 {
  let b = a + e;
  let nf = f32(n);
  let ra = rimSide(a, nf);
  if (ra == rimSide(b, nf)) { return rFlux; }
  let sealed = A.a.x > 0.5;
  let d = select(a, b, ra);
  let t = select(b, a, ra);
  let sOut = select(1.0, -1.0, ra);
  let thin = A.a.z > 0.5;
  var wf = 0.0;
  var ctRaw = 0.0;
  var over = 1.0;
  if (thin) {
    wf = wFlux(a, e, n);
    ctRaw = mx(t, n).r;
    over = max(select(ctRaw, mx(d, n).r, sOut * wf > 0.0), 1.0);
    if (!sealed && sOut * wf < 0.0 && ctRaw >= 1.0) { return wf * over; }
  }
  let nn = n * n;
  if (sealed || !thin || arrayLength(&mob) < u32(6 * nn)) {
    var rf = rFlux * lipShare(a, e, lipC, n);
    if (thin) {
      let most = wf * over;
      rf = select(clamp(rf, most, 0.0), clamp(rf, 0.0, most), wf >= 0.0);
    }
    return rf;
  }
  let kd = d.x + d.y * n;
  let kt = t.x + t.y * n;
  let md = mob[kd];
  let mt = abs(mob[kt]);
  if (md < 0.0 || mob[kt] >= 0.0) {
    let rf = rFlux * lipShare(a, e, lipC, n);
    let most = wf * over;
    return select(clamp(rf, most, 0.0), clamp(rf, 0.0, most), wf >= 0.0);
  }
  let bd = clamp(mob[nn + kd], 0.0, 1.0);
  let so = mob[3 * nn + kd];
  let cd = max(mx(d, n).r, 0.0);
  if (cd <= 0.0) { return 0.0; }
  let nRim = max(f32(select(0, 1, rimSide(d + vec2i(1, 0), nf)) + select(0, 1, rimSide(d - vec2i(1, 0), nf)) + select(0, 1, rimSide(d + vec2i(0, 1), nf)) + select(0, 1, rimSide(d - vec2i(0, 1), nf))), 1.0);
  let hd0 = mixGapAt(d, n, A.a.y * sub[0]);
  if (so <= 0.0) { return select(0.0, sOut * min(cd * max(sOut * wf, 0.0), 0.95 / nRim * cd * hd0), bd <= 1e-6); }
  let vOut = sOut * ve;
  let hf1 = 0.5 * (tfGap(d) + tfGap(t));
  let G = 2.0 * md * mt / max(md + mt, 1e-20);
  let jd = mob[2 * nn + kd];
  let vJ = -nf * G * jd / max(hf1, 1e-9);
  let vOil = so / max(1.0 - bd, 1e-6) * (vOut - vJ) + vJ;
  let scale = hf1 * A.b.y * sub[0] * nf;
  var qOut = vOil * scale;
  if (qOut >= 0.0) {
    qOut = max(qOut, sOut * wf - max(1.0 - cd, 0.0) * hd0 / nRim) * max(cd, 1.0);
    qOut = min(qOut, (0.95 / nRim) * cd * hd0);
    if (ctRaw >= 1.0) { qOut = min(qOut, max(sOut * wf, 0.0) * max(cd, 1.0)); }
  } else {
    let ct = clamp(ctRaw, 0.0, 1.0);
    let ht0 = mixGapAt(t, n, A.a.y * sub[0]);
    let phi = min(min(cd, 1.0), ct);
    qOut = max(qOut, -max(0.0, -min(vOut, 0.0) * scale) * phi);
    qOut = max(qOut, -0.45 * ct * ht0);
  }
  return sOut * qOut;
}
fn flux(a: vec2i, e: vec2i, n: i32) -> vec3f {`)
    .replace('  return vec3f(f.r * lipShare(a, e, c, n), f.g, f.b);',
      `  var rFlux = f.r;
  if (A.a.z > 0.5) {
    let hf0 = 0.5 * (mixGapAt(a, n, A.a.y * sub[0]) + mixGapAt(b, n, A.a.y * sub[0]));
    let hf1 = 0.5 * (tfGap(a) + tfGap(b));
    let co = clamp(ve * A.b.y * sub[0] * f32(n) * hf1 / hf0, -0.45, 0.45);
    var ro: f32;
    if (co >= 0.0) {
      let s = sb(mx(a, n).r - mx(a - e, n).r, mx(b, n).r - mx(a, n).r);
      ro = mx(a, n).r + 0.5 * (1.0 - co) * s;
    } else {
      let s = sb(mx(b, n).r - mx(a, n).r, mx(b + e, n).r - mx(b, n).r);
      ro = mx(b, n).r - 0.5 * (1.0 + co) * s;
    }
    rFlux = hf0 * co * ro;
  }
  return vec3f(rimOilFlux(a, e, ve, n, rFlux, c), f.g, f.b);`)
    .replace('  let m = here.rgb - d;',
      `  var m = here.rgb - d;
  if (A.a.z > 0.5) {
    let h0 = mixGapAt(p, n, A.a.y * sub[0]);
    let h1 = mixGapAt(p, n, (A.a.y + 1.0) * sub[0]);
    if (A.a.x < 0.5 && pastOpenRim(p) && arrayLength(&mixGap) >= u32(3 * n * n)) {
      let k = n * n + p.x + p.y * n;
      let l0 = h0 + max(mixGap[k], 0.0);
      let w = wFlux(p, vec2i(1, 0), n) - wFlux(p - vec2i(1, 0), vec2i(1, 0), n) + wFlux(p, vec2i(0, 1), n) - wFlux(p - vec2i(0, 1), vec2i(0, 1), n);
      let l1 = max(l0 - w, h1);
      let c1 = (here.r * h0 + mixGap[k + n * n] - d.r) / l1;
      mixGap[k] = l1 - h1;
      mixGap[k + n * n] = c1 * (l1 - h1);
      m.r = c1;
    } else {
      m.r = (here.r * h0 - d.r) / h1;
    }
  }`);
}
KERNELS.mixAdvectSub = mixVolumed(prebuiltFaces(thinFaced(substepped('mixAdvect'), 'mixAdvectSub'), 'mixAdvectSub'));
// And taking the air, as the colour's carries do (PLAN 15g-8e, 38h-19c): see wgsl/fluid/airCarry.ts.
KERNELS.mixAdvectSubAir = airMixed(KERNELS.mixAdvectSub);
/*
  The oil's colour carried as the oil is (PLAN 38w-29): bodyAdvect with the
  oil's own limiter, superbee (mixAdvect's for the oil, and why), and none of
  the corner's transverse share, which the oil's carry does not take.

  What was reported: Classic's colours washed out under a hand (the owner,
  round five, 2026-11-22: Beat Squeeze 0.6, Plate Rock 1.6); the oil's own
  colour fell 10,070 to 9,250 in 41 s on the live app. With Oil Bodies the
  plate's dye holds both liquids' colours and the oil carries its share of it
  beside; bodyPartition reads the water's share as the dye less the oil's,
  never less than none. Both were carried with van Leer's MC and the corner's
  share while the oil itself is carried with superbee and none, so the oil's
  edge and its colour's edge parted a little every substep, and where the
  colour ran ahead of its oil or lagged it bodyPartition handed it to the
  water. Carrying the oil's share with superbee alone (tried in PR #946) made
  it four times worse, and that is why: the oil's share then went where the
  oil went, but the dye still carried the oil's colour inside it the MC way,
  so the two disagreed by more, and the share was clipped to the dye.

  So the dye is carried as its two liquids: the water's share (bodyWater,
  the dye less the oil's) the way the water's colour is, MC with the corner,
  and the oil's share the way the oil is, then the two joined (bodyJoin).
  Measured with `npm run oilride` (Classic's liquid at 192², the hand
  above as Beat Squeeze kicks at 120 bpm and Plate Rock tipping round, 300
  steps): the oil's share went 5193.2 to 5164.9 before (0.54% handed to the
  water, about 4% over the owner's 41 s), 5193.1 to 5193.4 with this; of it,
  inside the oil, 98.8% kept against 99.3%. Moving the oil's colour with the
  oil's Cahn–Hilliard flux as well was tried and measured worse (5132.5,
  1.17% lost): PLAN 38w-29 keeps the reasons. Two passes a step more, both a
  load or two a cell; the oil's share's carry is the one it always ran.
*/
const MC_SLOPE = `fn mm(a: vec4f, b: vec4f) -> vec4f {
  let l = min(min(2.0 * abs(a), 2.0 * abs(b)), 0.5 * abs(a + b));
  return select(vec4f(0.0), sign(a) * l, a * b > vec4f(0.0));
}`;
const PPM_BODY = /fn ppm\([^)]*\) -> vec4f \{[^]*?\n\}/;
if (KERNELS.bodyAdvect.split(MC_SLOPE).length !== 2 || !PPM_BODY.test(KERNELS.bodyAdvect)) throw new Error('bodyAdvect cannot take the oil\'s limiter: its slope moved');
KERNELS.bodyAdvectSharp = KERNELS.bodyAdvect
  .replace(MC_SLOPE, `fn sb1(a: f32, b: f32) -> f32 {
  if (a * b <= 0.0) { return 0.0; }
  return sign(a) * max(min(2.0 * abs(a), abs(b)), min(abs(a), 2.0 * abs(b)));
}
fn mm(a: vec4f, b: vec4f) -> vec4f { return vec4f(sb1(a.x, b.x), sb1(a.y, b.y), sb1(a.z, b.z), sb1(a.w, b.w)); }`)
  .replace(PPM_BODY, 'fn ppm(d: vec2i, e: vec2i, qm1: vec4f, q0: vec4f, qp1: vec4f, s: vec4f, dir: f32, cAbs: f32, n: i32) -> vec4f { return s; }');
KERNELS.bodyAdvectSharpSub = heldOutflow(prebuiltFaces(thinFaced(substepped('bodyAdvectSharp'), 'bodyAdvectSharpSub'), 'bodyAdvectSharpSub'), 'bodyAdvectSharpSub');
/*
  And taking the air (PLAN 38w-32): the oil's colour with a bubble on the
  plate, the same room the water's colour is carried in (airLiquid), so the
  split carry runs whether or not there is air. Where either cell of a face
  has air the face is first order in both carries, so the limiter only
  differs away from the bubble, which is where the oil's edge is.
*/
KERNELS.bodyAdvectSharpSubAir = airLiquid(KERNELS.bodyAdvectSharpSub, 'bodyAdvectSharpSubAir', 'A.a.x * sub[0]');
// Both shares in one pass (PLAN 38w-33, wgsl/fluid/split.ts), in the same room.
KERNELS.bodyAdvectSplitSubAir = monomorph(airLiquid(KERNELS.bodyAdvectSplitSub, 'bodyAdvectSplitSubAir', 'A.a.x * sub[0]'), 'bodyAdvectSplitSubAir');
KERNELS.bodyAdvectSplitSub = monomorph(KERNELS.bodyAdvectSplitSub, 'bodyAdvectSplitSub');

// The maze's sixths read the step's kept faces and hold them as the planned carries do (PLAN 19ak-38d-2f, wgsl/fluid/held.ts).
KERNELS.bodyAdvectThin = heldOutflow(prebuiltFaces(cornered(thinFaced(KERNELS.bodyAdvect, 'bodyAdvectThin'), 'bodyAdvectThin'), 'bodyAdvectThin'), 'bodyAdvectThin', heldWith('1.0', 'flow', true));
KERNELS.bodyAdvectThinAir = airLiquid(KERNELS.bodyAdvectThin, 'bodyAdvectThinAir', 'A.a.x');
// And the old plate's: its faces built once a step by pressedFaces, every carry held (PLAN 19ak-38d-2f). Last: the thin kernels above derive from these.
KERNELS.pressedFaces = pressedFaces(KERNELS.bodyAdvect);
// The planned substeps' kept outflow on a step past the clamp (PLAN 19ak-38d-2g).
KERNELS.carryClamped = CARRY_CLAMPED;
for (const name of ['bodyAdvect', 'bodyAdvectSharp']) KERNELS[name] = heldOutflow(keptFaces(KERNELS[name], name), name, HELD_KEPT);
KERNELS.bodyAdvectAir = airLiquid(KERNELS.bodyAdvect, 'bodyAdvectAir', 'A.a.x');
KERNELS.bodyAdvectAirHalf = airHalfStored(KERNELS.bodyAdvectAir, 'bodyAdvectAirHalf');
KERNELS.airGiveKept = AIR_GIVE_KEPT;
KERNELS.airLevels = AIR_LEVELS;

/*
  The ferrofluid's carry on a thin gap in as many substeps as the step's flow
  needs (PLAN 27b-2), as the colour's carries take them (carryPlan, above).

  What was reported: with the deeper, dish-wide kick of PLAN 27b, the
  ferrofluid poured round Classic's middle was drawn into it while the band
  played (`npm run ferrodrift` on the Mac: its mean distance from the middle
  0.308 to 0.273 in the 2.5 s before the check holds the plate, the disc 0.12
  round the middle 0.130 to 0.278). In the lab, six kicks at Classic's
  squeeze pulled the ring from 0.307 to 0.236 of the plate out, the disc from
  0.095 to 0.47, where the old palm's kicks moved it 0.0005. It is the bug
  carryPlan's comment tells for the colour: the glass coming down moves the
  liquid up to 14 cells a step on 256² (the plan's own Courant number, read
  step by step), and the ferrofluid took a fixed six substeps of 0.45 of a
  cell, 2.7 cells a step. So it was left behind by the press and carried in
  all the way by the slower release: out short, back in full, a ratchet to
  the middle every kick. With 33 substeps every step the same six kicks left
  the ring at 0.310, the colour's own ring, carried in its plan, at 0.311.

  So the phase takes the plan's count, never fewer than the six (or a hand's)
  it took before, so a step that needs no more is carried exactly as it was.
  Each substep is phaseAdvect then phaseGrid, which is already a pair: the
  first writes the write field from the read, the second the read from the
  write, so a substep not needed is two dispatches of no workgroups and the
  phase ends where it began. phasePlan writes one indirect dispatch for each
  substep and the share 1/m; the two kernels take their substep's place in
  the step, j of m, from A.a.y and A.a.x.
*/
function sharedOut(src: string, name: string, after: string, binding: number, swap: Record<string, string>): string {
  const bound = `${after}\n@group(0) @binding(${binding}) var<storage, read> psub: array<f32>;`;
  const keys = Object.keys(swap);
  if (!src.includes(after) || keys.some((k) => !src.includes(k)) || src.includes('psub')) throw new Error(`${name} cannot take the phase's plan: its bindings or its substep moved`);
  return src.replace(after, bound).replace(new RegExp(keys.map((k) => k.replaceAll('.', '\\.')).join('|'), 'g'), (m) => swap[m]);
}
KERNELS.phaseAdvectPlan = sharedOut(KERNELS.phaseAdvect, 'phaseAdvectPlan', '@group(0) @binding(10) var stand: texture_2d<f32>;', 11, {
  'A.a.y': '(A.a.y * psub[0])', 'A.a.z': '((A.a.y + 1.0) * psub[0])', 'A.b.y': '(A.b.y * psub[0])',
});
KERNELS.phaseGridPlan = sharedOut(KERNELS.phaseGrid, 'phaseGridPlan', '@group(0) @binding(6) var stand: texture_2d<f32>;', 7, {
  'A.a.x': '((A.a.x + 1.0) * psub[0])',
});
/*
  The phase's substeps: the colour's plan (sub[1], odd), never fewer than
  A.a.x, never more than A.a.y; A.a.z the workgroups across the grid. One
  indirect dispatch a substep, the share in psub.
*/
KERNELS.phasePlan = `${HEAD}
@group(0) @binding(2) var<storage, read> sub: array<f32>;
@group(0) @binding(3) var<storage, read_write> ind: array<u32>;
@group(0) @binding(4) var<storage, read_write> psub: array<f32>;
@compute @workgroup_size(1)
fn main() {
  let m = u32(clamp(max(A.a.x, sub[1]), 1.0, A.a.y));
  let w = u32(A.a.z);
  for (var j = 0u; j < u32(A.a.y); j++) {
    let on = j < m;
    ind[3u * j] = select(0u, w, on);
    ind[3u * j + 1u] = select(0u, w, on);
    ind[3u * j + 2u] = 1u;
  }
  psub[0] = 1.0 / f32(m);
  psub[1] = f32(m);
}`;

/**
 * `kernel`'s answers, kept, with the source each was made from.
 *
 * `kernel` is asked on every dispatch, about five hundred a step a layer, for
 * the source its pipeline is cached by. It made a new string each time, a
 * `replaceAll` over 2 to 10 KB, which the pipeline cache's map then had to
 * flatten and hash again to find a pipeline it already had: half a megabyte of
 * garbage a step at 512², most of what the step allocated (`npm run encode`),
 * and the page's collector stopping it to sweep that up is a hitch on the
 * plate with the GPU idle. The same string every time is hashed once and
 * compared by identity after. The source is kept beside the answer so a
 * kernel whose text changed (a harness that swaps one) is made again rather
 * than served stale.
 */
const formatted = new Map<string, Map<string, { src: string; out: string }>>();

/** A kernel's source with its storage format filled in (WGSL has no format generics). */
export function kernel(name: string, dstFormat: string): string {
  const src = KERNELS[name];
  if (!src) throw new Error(`no such fluid kernel: ${name}`);
  let byFormat = formatted.get(name);
  if (!byFormat) { byFormat = new Map(); formatted.set(name, byFormat); }
  const hit = byFormat.get(dstFormat);
  if (hit && hit.src === src) return hit.out;
  const out = src.replaceAll('DYE_FORMAT', dstFormat);
  byFormat.set(dstFormat, { src, out });
  return out;
}
