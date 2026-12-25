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
 * after it move c by a little).
 *
 * Where the new grid puts bead oil in a cell that is not a trough's (the
 * rim's circle falls across other cells on another grid), the oil goes to
 * the trough cells beside it, shared equally among them: that is where it
 * stood on the old grid, past the rim, and the area resample only smeared
 * it a cell inward. Until PLAN 18g-8e it was folded into that cell's own
 * column, c + B / h, which kept it on paper and lost it on the next step:
 * at 192² after a second of Classic's kicks the last ring inside the rim
 * read shares up to 24 (a bead of 10 rest gaps folded into a column 0.44 of
 * one deep), and mixUpdate's and mixPhase's ±8 runaway guard cut the rest
 * on the new grid's first step, −0.028% of all the oil in a step a
 * millionth of a second long (oilkept's ask 5, bar 0.020%; main read
 * −0.019%, its beads smaller). With the guards off the same step kept it to
 * the last digit, 9056.281 → 9056.281, so the guard was what cut it, and
 * the guard is right to: no column holds 24 times itself. Laid in the
 * trough, the largest share after the move reads 1.004 (was 24.35) and ask
 * 5 −0.002%. A cell with no trough beside it (two in, rare) still folds
 * into its own column.
 *
 * A trough cell whose share is nearly none (c ≤ 0.001) cannot carry a bead
 * at its share (E = B / c would stand hundreds of gaps tall), so its oil,
 * the column's and the bead's, is laid as a full column (c = 1) with the
 * rest as a bead of oil, or folded into the column where it fits under
 * full: never a share past 1, which the same guard would cut.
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
// How many of the four cells beside q (a cell inside the rim, so all four are on the grid) are the trough's.
fn troughBeside(q: vec2i) -> f32 {
  return f32(pastOpenRim(q + vec2i(1, 0))) + f32(pastOpenRim(q - vec2i(1, 0))) + f32(pastOpenRim(q + vec2i(0, 1))) + f32(pastOpenRim(q - vec2i(0, 1)));
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let m = textureLoad(src, p, 0);
  let h = max(textureLoad(sq, p, 0).r, 0.004) / A.a.x;
  var c = m.r;
  var e = 0.0;
  var b = max(m.a, 0.0);
  if (pastOpenRim(p)) {
    // The bead oil the cells inside the rim beside this one send it (above), each shared among its trough cells.
    for (var i = 0; i < 4; i++) {
      let q = p + select(select(vec2i(0, -1), vec2i(0, 1), i == 2), select(vec2i(-1, 0), vec2i(1, 0), i == 0), i < 2);
      if (q.x < 0 || q.y < 0 || q.x >= n || q.y >= n || pastOpenRim(q)) { continue; }
      let bq = max(textureLoad(src, q, 0).a, 0.0);
      if (bq > 0.0) { b = b + bq / troughBeside(q); }
    }
    if (c > 0.001) {
      e = b / c;
    } else if (c * h + b > h) {
      e = c * h + b - h;
      b = e;
      c = 1.0;
    } else {
      c = c + b / h;
      b = 0.0;
    }
  } else if (troughBeside(p) < 0.5) {
    c = c + b / h;
    b = 0.0;
  } else {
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
