/**
 * How much liquid stands in each cell once the flow has carried it, and how
 * much should (PLAN 38h-16ag): the two numbers the levelling is made of.
 *
 * What was wrong: the air's displacement was counted twice on the old plate.
 * The projection gives air that arrives a source, so the flow carries liquid
 * out from under it, and `airExclude` (gap.ts) then lifted the whole of the
 * air's displacement again out of what the flow had left. On the substep
 * carry alone, before this, the level pass still piled dye round a fresh
 * bubble to 1.18 of the pool (`npm run bubblelevel`, 128 cells).
 *
 * So the levelling only tops up. The first number, `was`, is the liquid that
 * stands in a cell after the carry: what it held before the air came, less
 * what its four faces took out in all the substeps, on the faces and with
 * the clamp the carry itself used (`airFaces`). The carry handed out dye in
 * the same proportion, so `was` is what the cell's dye is dissolved in. The
 * second, `now`, is the liquid that should stand there: the room the air
 * leaves it, times how far the flow's sink has already raised the plate's
 * level (`A.b.z`). The projection takes the source back as a sink spread
 * evenly over the plate, so a cell far from the air has given up its share
 * in advance; without that factor every liquid cell would read as short.
 *
 * A cell no air touched, this step or the last, keeps `was` and `now` equal
 * to its share of the column and is left as it is. The solve's residual
 * divergence is small but everywhere, and answering it would hand every
 * cell of the plate a little of the plate's mean colour each step.
 *
 * Why its own pass: `airRing` (gap.ts) asks what stood in a cell inside a
 * loop along eight rays. A WGSL function is pasted in at each call (the
 * stall of 38g-2s), so four kept faces read in that loop took the lab past
 * 13 GB building one pipeline, and it was killed. Summed once here for each
 * cell, the levelling reads one number.
 *
 * `A.a.x` = bubbleClear, `A.b` = (substeps carried, 0 when the carry crossed
 * no kept faces; one substep's displacement; the level's rise; 0).
 */
import { AIR_FACES, AIR_LIQUID } from './airFaces';
import { HEAD, W } from './shared';

export const AIR_LEVELS = /* wgsl */ `
${HEAD}
@group(0) @binding(2) var<storage, read> kept: array<vec4f>;
@group(0) @binding(3) var air: texture_2d<f32>;
@group(0) @binding(4) var airPrev: texture_2d<f32>;
@group(0) @binding(5) var<storage, read_write> wet: array<vec2f>;
${AIR_LIQUID}${AIR_FACES}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy); let n = i32(S.n);
  let clear = clamp(A.a.x, 0.0, 1.0);
  let a = textureLoad(air, p, 0).r;
  let b = textureLoad(airPrev, p, 0).r;
  var was = airLiquid(b, clear);
  var now = airLiquid(a, clear);
  if (A.b.x > 0.5 && max(a, b) > 0.0) {
    was = max(was - A.b.x * dot(airFaces(p, n), vec4f(1.0)), 0.0);
    now *= A.b.z;
  }
  wet[p.x + p.y * n] = vec2f(was, now);
}`;
