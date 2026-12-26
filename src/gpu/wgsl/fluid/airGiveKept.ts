/**
 * airGive for the old plate (Thin Gap off), on the faces its pressure kept
 * (PLAN 38h-16ag, 38h-16z, 38h-16ab).
 *
 * What was reported (`npm run bubblecarry`, 2026-12-25, 128 cells, Thin Gap
 * off): a bubble growing from radius 0.005 to 0.05 added 0.573% to the dye
 * on the plate and took 0.402% of a poured liquid and 0.339% of the
 * chemistry; a bubble drifting 0.43 cell a step took 0.601% of the liquid
 * and 4.283% of the chemistry, one drifting a twelfth of a cell a step
 * 0.785% and 4.534%. The bar is 0.1%.
 *
 * What was measured: airExclude, which lifts the dye the air displaced and
 * levels it over the wet plate, keeps the total exactly. The gain and the
 * losses are the carry's. The old plate carried what the liquid holds with
 * MacCormack's backtrace, which reads a value from where the flow came from
 * and writes it where the flow went. That is a carry of a concentration: it
 * keeps a total only where the flow neither gathers nor spreads. Under a
 * bubble the flow does both, on purpose: the projection gives the air's
 * arrival a source, so liquid leaves the cells the air takes, and a sink
 * over the whole plate, so the plate's liquid stays what it was. A backtrace
 * through that flow makes dye where it spreads and unmakes it where it
 * gathers, and nothing makes the two sums agree. The hold of PR 2258
 * (macCormackAir) put the divergence term back within two cells of the air,
 * which carried the source's half and left the sink's: the plate-wide sink
 * thickened the dye everywhere else, and airExclude then levelled the lifted
 * dye on top of it. Five carries built on the backtrace were tried
 * (docs/plan/log/2026-12/25-bubble-carry-totals.md) and each made the
 * growing bubble or the put-down worse.
 *
 * Why this and not a correction: a total is kept by construction only when
 * what leaves one cell through a face is what arrives in the next, the flux
 * form. The Thin Gap plate already carries that way under a bubble, with
 * three pieces (the comment above airLiquid in wgsl/fluid.ts): a give
 * kernel, a flux carry that asks an air-holding donor for what it hands on
 * per unit of its liquid, and substeps short enough that no face moves more
 * than 0.45 of a cell. The old plate has the same faces to carry through:
 * pressedFaces keeps, once a step, the velocity its pressure left on every
 * face, the field whose divergence is exactly the projection's source and
 * sink. So the old plate takes the same three pieces on those faces:
 * `bodyAdvectAir` is its kept flux carry with the air's donor rule
 * (airLiquid), and this kernel is its give.
 *
 * What it writes, per cell, before each substep: `give`, one over the room a
 * cell with air in it divides its liquid's amount among (its liquid and all
 * that comes in, or all that goes out where that is more), or for a cell
 * with no air one over its summed outflow where that is past 1; and
 * `inflow`, what comes in through its four faces (east, west, north, south).
 * The carry reads its neighbours' instead of rebuilding their faces.
 *
 * "Its liquid" is what really stands in the cell, not what the air's
 * schedule leaves it. The first version of this kernel took the schedule
 * (`liquidAt`, the cover blended from last step's to this one's over the
 * substeps), which is right only if the flow empties a cell exactly as fast
 * as the air fills it. It does not: the projection holds a source to
 * AIR_RATE_MOST a second, so on the step a bubble is put down about a third
 * of its column has not left by the end, and the plate-wide sink takes its
 * thousandths everywhere. Dividing by the smaller, scheduled liquid handed
 * each face more dye than the liquid crossing it held, up to 1.18 of the
 * pool's, and that stood as a rim round the bubble until it popped and the
 * hole filled from it (`npm run bubblelevel`: the popped hole 1.15 to 1.21
 * of the pool, its deepest cell 1.33 against a bar of 1.25). So the liquid is
 * counted: what the air had left last step, less what the substeps before
 * this one took out through the four faces, the same faces the carry uses.
 * The dye then leaves at the strength it stands at, the rim reads 1.005,
 * and what the flow could not move in time is the levelling's
 * (airLevels.ts counts it by the same sum).
 *
 * Whether a cell has air in it is still asked of the schedule (`l`), because
 * the carry asks it that way, and the two must agree on which rule a donor
 * follows.
 *
 * The one thing that must not drift: the Courant number here is the carry's
 * own, the kept face times the substep's displacement times the grid,
 * clamped to 0.45, zero through the grid wall. A give sized by any other
 * face would divide a cell's amount by a room its carry does not use, and
 * the total would move by the difference.
 */

import { LIQUID_LEAST, airLiquidAt } from './airCarry';
import { AIR_FACES } from './airFaces';
import { HEAD, W } from './shared';

export const AIR_GIVE_KEPT = /* wgsl */ `
${HEAD}
@group(0) @binding(2) var<storage, read> kept: array<vec4f>;
@group(0) @binding(3) var give: texture_storage_2d<r32float, write>;
@group(0) @binding(4) var airWas: texture_2d<f32>;
@group(0) @binding(5) var airNow: texture_2d<f32>;
@group(0) @binding(6) var inflow: texture_storage_2d<rgba32float, write>;
${AIR_FACES}
${airLiquidAt('A.a.x')}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy); let n = i32(S.n);
  let l = liquidAt(p, n); let o = airFaces(p, n);
  let out = dot(max(o, vec4f(0.0)), vec4f(1.0));
  let was = A.a.y * clamp(textureLoad(airWas, p, 0).r, 0.0, 1.0);
  let stands = max(1.0 - was - A.a.x * A.a.z * dot(o, vec4f(1.0)), ${LIQUID_LEAST.toFixed(4)});
  let room = max(stands + dot(max(-o, vec4f(0.0)), vec4f(1.0)), out);
  let full = 1.0 / max(out, 1.0);
  textureStore(give, p, vec4f(select(1.0 / room, full, l >= 1.0), 0.0, 0.0, 1.0));
  textureStore(inflow, p, max(-o, vec4f(0.0)));
}`;
