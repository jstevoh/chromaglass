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
 * The one thing that must not drift: the Courant number here is the carry's
 * own, the kept face times the substep's displacement times the grid,
 * clamped to 0.45, zero through the grid wall. A give sized by any other
 * face would divide a cell's amount by a room its carry does not use, and
 * the total would move by the difference.
 */

import { airLiquidAt } from './airCarry';
import { KEPT_FACE } from './held';
import { HEAD, W } from './shared';

export const AIR_GIVE_KEPT = /* wgsl */ `
${HEAD}
@group(0) @binding(2) var<storage, read> kept: array<vec4f>;
@group(0) @binding(3) var give: texture_storage_2d<r32float, write>;
@group(0) @binding(4) var airWas: texture_2d<f32>;
@group(0) @binding(5) var airNow: texture_2d<f32>;
@group(0) @binding(6) var inflow: texture_storage_2d<rgba32float, write>;
${KEPT_FACE}
${airLiquidAt('A.a.x')}
// The Courant number through the face a → a + e this substep: bodyAdvectAir's own.
fn airFaceC(a: vec2i, e: vec2i, n: i32) -> f32 {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return 0.0; }
  return clamp(keptVel(a, e, n) * A.b.y * f32(n), -0.45, 0.45);
}
// Outward positive: east, west, north, south.
fn airFaces(a: vec2i, n: i32) -> vec4f {
  let x = vec2i(1, 0); let y = vec2i(0, 1);
  return vec4f(airFaceC(a, x, n), -airFaceC(a - x, x, n), airFaceC(a, y, n), -airFaceC(a - y, y, n));
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy); let n = i32(S.n);
  let l = liquidAt(p, n); let o = airFaces(p, n);
  let out = dot(max(o, vec4f(0.0)), vec4f(1.0));
  let room = max(l + dot(max(-o, vec4f(0.0)), vec4f(1.0)), out);
  let full = 1.0 / max(out, 1.0);
  textureStore(give, p, vec4f(select(1.0 / room, full, l >= 1.0), 0.0, 0.0, 1.0));
  textureStore(inflow, p, max(-o, vec4f(0.0)));
}`;
