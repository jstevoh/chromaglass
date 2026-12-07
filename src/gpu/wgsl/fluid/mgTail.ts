/**
 * The open plate's coarse levels in one pass (PLAN H2c-1b): every level of
 * the old projection's multigrid at `ONE_PASS_N` cells a side or fewer,
 * solved by one workgroup in one dispatch a V-cycle, where `vcycle`
 * (fluid/passes.ts) ran a dispatch a half-sweep, a restriction and a
 * prolongation each.
 *
 * What was measured. On the open plate (the thin gap off) the projection
 * runs twice a step, two V-cycles each (MG_CYCLES), and at 512² the levels
 * of 48² or less are 32², 16², 8² and 4²: ten dispatches on each of the
 * first three and thirty-two on 4² (sixteen red-black sweeps), sixty-two a
 * V-cycle and four V-cycles a step. A dispatch there is nearly all overhead
 * (thinCoarse.ts has the numbers: about 10 to 14.5 µs a dependent dispatch
 * on an M-series laptop whatever it does, and a 4² half-sweep is 8 cells).
 * The thin solve's tail went this way in H2c-1 (#1136); this is the same
 * pattern on the plain Poisson operator.
 *
 * The same physics. Nothing about the solve changes: the same operator
 * (4p − Σ neighbours = b, the Neumann wall read as the edge cell), the same
 * V-cycle, the same sweeps in the same order, the same restriction and the
 * same bilinear prolongation. Each phase below is the per-level kernel's
 * arithmetic (`mgSmooth`, `mgRestrict`, `mgProlong` in pressure.ts) with an
 * offset into the level's place in a shared buffer, written with the same
 * expressions in the same order, so it gives the same bits, and
 * `npm run onepass` holds it to that: the open plate's pressure after a
 * step, one pass against level by level, equal word for word.
 *
 * Where the levels live. As the thin tail's: the top tail level's `mg` p
 * and b hold every level below it too, each after the one above
 * (fluid/core.ts sizes them), so the restriction into the top tail level
 * and the prolongation out of it, which stay per-level dispatches, bind
 * those buffers whole and touch only their first n² as they always have.
 *
 * Why the first sweep's zero guess is a zero in memory here. `mgSmooth`
 * reads a coarse level's guess as zero on its first sweep without a
 * zeroing dispatch (H2c-3): every read it skips is of a cell that holds
 * zero, so the sum is the same +0.0 either way (`npm run foldzero`). In one
 * dispatch the zeroing costs no dispatch, so the tail writes the zeros (the
 * top level's in phase 0, each level below as the restriction fills its
 * right-hand side) and every sweep reads memory: the same bits, and one
 * kind of sweep where there were two.
 *
 * Why the helpers have one or two call sites and the V-cycle is one loop
 * of numbered phases: thinCoarse.ts, the lab's software WebGPU, which
 * inlines every call and makes every barrier in a loop a resumable point;
 * written as the dispatches are it ate 16 GB compiling. A sum of four is
 * kept left to right from its first term, as the per-level kernels' are.
 */

import { HEAD } from './shared';
import { ONE_PASS_GROUP } from '../thinCoarse';

/** The most tail levels the kernel keeps sizes for: 48 halves to 4 in four steps, so 8 is room to spare. */
const MG_TAIL_LEVELS = 8;

export const MG_TAIL_KERNELS: Record<string, string> = {
  /*
    One V-cycle of the old projection's tail, from its top level down and
    back, as `vcycle` runs it level by level: the top level's pressure
    zeroed; on each level but the last its 2·sweeps half-sweeps, its
    residual summed onto the next level's right-hand side and the next
    level's pressure zeroed; the last level's 2·coarse half-sweeps; then on
    the way up each level's correction prolonged and its sweeps again.

    A.a = (the top tail level's n, the tail's level count, MG_SWEEPS,
    MG_COARSE_SWEEPS). Bindings: 2 the pressure, 3 the right-hand side, the
    top tail level's `mg` p and b.
  */
  mgTail: `${HEAD}
@group(0) @binding(2) var<storage, read_write> P: array<f32>;
@group(0) @binding(3) var<storage, read_write> B: array<f32>;
fn tailLevels(n0: i32, count: i32) -> array<vec2i, ${MG_TAIL_LEVELS}> {
  var lv: array<vec2i, ${MG_TAIL_LEVELS}>;
  var n = n0;
  var o = 0;
  for (var k = 0; k < count; k++) {
    lv[k] = vec2i(n, o);
    o += n * n;
    n = (n + 1) / 2;
  }
  return lv;
}
// mgSmooth's and mgRestrict's Σ neighbours on the level at (o, n): the wall reads the edge cell.
fn tailSum(o: i32, x: i32, y: i32, n: i32) -> f32 {
  let w = P[o + clamp(x - 1, 0, n - 1) + clamp(y, 0, n - 1) * n];
  let e = P[o + clamp(x + 1, 0, n - 1) + clamp(y, 0, n - 1) * n];
  let s = P[o + clamp(x, 0, n - 1) + clamp(y - 1, 0, n - 1) * n];
  let t = P[o + clamp(x, 0, n - 1) + clamp(y + 1, 0, n - 1) * n];
  return w + e + s + t;
}
/*
  One phase on the level at (o, n): kind 0 zeroes its pressure, 1 is a
  red-black half-sweep of the given parity (mgSmooth), 2 sums its residual
  onto the next level at (oc, nc) and zeroes that level's pressure
  (mgRestrict, and the zero mgSmooth's first sweep reads), 3 adds the next
  level's correction (mgProlong).
*/
fn tailPhase(li: i32, kind: i32, o: i32, n: i32, parity: i32, oc: i32, nc: i32) {
  if (kind == 0) {
    for (var i = li; i < n * n; i += ${ONE_PASS_GROUP}) { P[o + i] = 0.0; }
  } else if (kind == 1) {
    let half = (n + 1) / 2;
    for (var i = li; i < n * half; i += ${ONE_PASS_GROUP}) {
      let y = i / half;
      let x = 2 * (i % half) + ((y + parity) & 1);
      if (x >= n) { continue; }
      let s = tailSum(o, x, y, n);
      P[o + x + y * n] = (B[o + x + y * n] + s) * 0.25;
    }
  } else if (kind == 2) {
    for (var i = li; i < nc * nc; i += ${ONE_PASS_GROUP}) {
      let x0 = 2 * (i % nc);
      let y0 = 2 * (i / nc);
      var sum = 0.0;
      for (var d = 0; d < 4; d++) {
        let x = x0 + (d & 1);
        let y = y0 + (d >> 1);
        // Zero for a fine cell past the grid: an odd level's last coarse row or column covers one fine cell.
        var r = 0.0;
        if (x < n && y < n) {
          let s = tailSum(o, x, y, n);
          r = B[o + x + y * n] - (4.0 * P[o + x + y * n] - s);
        }
        if (d == 0) { sum = r; } else { sum = sum + r; }
      }
      B[oc + i] = sum;
      P[oc + i] = 0.0;
    }
  } else {
    for (var i = li; i < n * n; i += ${ONE_PASS_GROUP}) {
      let x = i % n;
      let y = i / n;
      let c = (vec2f(f32(x), f32(y)) + 0.5) * 0.5 - 0.5;
      let c0 = vec2i(floor(c));
      let f = c - vec2f(c0);
      let x0 = clamp(c0.x, 0, nc - 1);
      let x1 = clamp(c0.x + 1, 0, nc - 1);
      let y0 = clamp(c0.y, 0, nc - 1) * nc;
      let y1 = clamp(c0.y + 1, 0, nc - 1) * nc;
      let v = mix(mix(P[oc + x0 + y0], P[oc + x1 + y0], f.x),
                  mix(P[oc + x0 + y1], P[oc + x1 + y1], f.x), f.y);
      P[o + i] = P[o + i] + v;
    }
  }
}
@compute @workgroup_size(${ONE_PASS_GROUP})
fn main(@builtin(local_invocation_index) lu: u32) {
  let li = i32(lu);
  let count = i32(A.a.y);
  let last = count - 1;
  let lv = tailLevels(i32(A.a.x), count);
  /*
    The phases, numbered as the thin tail's (thinCoarse.ts): the top
    level's zero; on each level but the last, 2·sweeps half-sweeps and the
    restriction; the last level's 2·coarse half-sweeps; then on each level
    from the last but one up, the prolongation and 2·sweeps half-sweeps.
  */
  let sweeps = i32(A.a.z);
  let per = 2 * sweeps + 1;
  let down = last * per;
  let bottom = 2 * i32(A.a.w);
  let phases = 1 + down + bottom + down;
  for (var ph = 0; ph < phases; ph++) {
    var kind = 0;
    var k = 0;
    var parity = 0;
    let q = ph - 1;
    if (ph == 0) {
      kind = 0;
    } else if (q < down) {
      k = q / per;
      let r = q % per;
      kind = select(2, 1, r < 2 * sweeps);
      parity = r & 1;
    } else if (q < down + bottom) {
      k = last;
      kind = 1;
      parity = (q - down) & 1;
    } else {
      let q3 = q - down - bottom;
      k = last - 1 - q3 / per;
      let r = q3 % per;
      kind = select(1, 3, r == 0);
      parity = (r - 1) & 1;
    }
    let kn = min(k + 1, last);
    tailPhase(li, kind, lv[k].y, lv[k].x, parity, lv[kn].y, lv[kn].x);
    storageBarrier();
  }
}`,
};
