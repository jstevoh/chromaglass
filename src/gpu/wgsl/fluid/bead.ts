/**
 * The trough's beads across a grid move (PLAN 47p-7c-2w-d-3e).
 *
 * Past the open rim the oil's carry keeps each cell's bead: the liquid a
 * press drove out over the rim, stood past the cell's gap, and the oil in it
 * (mixVolumed in wgsl/fluid.ts, kept in the mix's gap buffer after the gap
 * it has seen: the bead in its second third, the bead's oil in its last).
 * Under Classic's glass kicked every step, 2.5% of the oil stood in those
 * beads after a second (lab, 256²), and a grid move builds the next solver's
 * buffers empty: left there, a move would take it off the plate.
 *
 * So the bead's oil goes with the mix. `handOver` writes it into the carried
 * copy's fourth channel (mixBeadFold), which at that point holds nothing the
 * next step needs (Cahn–Hilliard's chemical potential, which mixMu makes
 * again before mixUpdate reads it, and the carry only passes it on);
 * `takeOver` resamples the copy by area with the rest (carryArea, which
 * keeps each channel's sum over the plate), and mixBeadLay lays it back.
 * In a trough cell the bead is laid at the oil's share of it, E = B / c,
 * which is what the carry leaves (B = c·E after every substep; the passes
 * after it move c by a little); where the new grid puts bead oil in a cell
 * that is not a trough's (the rim's circle falls across other cells on
 * another grid), or in one whose share is nearly none, it is folded into
 * that cell's own column, c + B / h, which keeps it as main kept all of it.
 */

import { HEAD, W } from './shared';

export const TROUGH_BEAD_KERNELS: Record<string, string> = {
  /*
    The mix with each cell's bead oil in its fourth channel, into the carried
    copy. A.a.x = 1 when the buffer holds beads (three planes), else 0.
  */
  mixBeadFold: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
@group(0) @binding(4) var<storage, read> mixGap: array<f32>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let m = textureLoad(src, p, 0);
  var b = 0.0;
  if (A.a.x > 0.5 && arrayLength(&mixGap) >= u32(3 * n * n)) { b = mixGap[2 * n * n + p.x + p.y * n]; }
  textureStore(dst, p, vec4f(m.rgb, b));
}`,

  /*
    The carried mix laid back (after carryArea), its fourth channel the bead
    oil: a trough cell's bead and its oil into the buffer, or the oil folded
    into the cell's share; the fourth channel left empty, every cell's bead
    written (so a cell with none has none). A.a.x = the rest gap.
  */
  mixBeadLay: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var sq: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
@group(0) @binding(5) var<storage, read_write> mixGap: array<f32>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let m = textureLoad(src, p, 0);
  var c = m.r;
  var e = 0.0;
  var b = max(m.a, 0.0);
  if (pastOpenRim(p) && c > 0.001) {
    e = b / c;
  } else {
    c = c + b / (max(textureLoad(sq, p, 0).r, 0.004) / A.a.x);
    b = 0.0;
  }
  if (arrayLength(&mixGap) >= u32(3 * n * n)) {
    let k = n * n + p.x + p.y * n;
    mixGap[k] = e;
    mixGap[k + n * n] = b;
  }
  textureStore(dst, p, vec4f(c, m.g, m.b, 0.0));
}`,
};
