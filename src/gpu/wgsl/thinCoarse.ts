/**
 * The thin solve's coarse levels in one pass (PLAN H2c-1): every level of
 * the multigrid at `ONE_PASS_N` cells a side or fewer, solved by a single
 * workgroup in one dispatch instead of a dispatch a sweep, a restriction, a
 * zeroing and a prolongation each (fluid/passes.ts, hsCycle).
 *
 * What was measured. The thin gap's V-cycle is eleven dispatches a level
 * and thirty-two at the coarsest (sixteen red-black sweeps), two cycles a
 * step (MG_CYCLES), and on the levels of 48² or less that is about 134
 * dispatches a step at 768² (research 03-speedup-assumptions.md, counted
 * from the code). A dispatch there is nearly all overhead: on an M-series laptop a
 * dependent dispatch costs about 10 to 14.5 µs whatever it does, and a 6²
 * sweep does 18 cells of work. At 768² that is 2 to 4% of the step; at 256²,
 * the grid a small laptop holds at 60 fps and phones run, the step is about 5.5 ms
 * and the coarse levels' dispatches are most of it.
 *
 * Why one workgroup and storage, not workgroup memory. The levels are 48²,
 * 24², 12², 6² at 768² (32² down to 4² at 512² and 256²): about 3,000 cells,
 * and the pressure, the right-hand side, the rim and the two faces of each
 * are 20 bytes a cell, 61 KB, past the 16 KB of workgroup memory core WebGPU
 * promises. In storage they stay in the GPU's cache anyway, and a
 * `storageBarrier` orders one workgroup's own storage writes against its
 * reads, which is all a sweep needs from the one before it. One workgroup
 * of 256 threads walks each level's cells in strides, barrier between
 * phases, the same phases in the same order as the dispatches they replace.
 *
 * Why the arithmetic is written out again here. Each phase below is the
 * per-level kernel's arithmetic with an offset into the level's place in a
 * shared buffer: `tailSmooth` is `hsSmooth`, `tailRes` `hsRestrict`'s res,
 * `tailProlong` `hsProlong`, `tailFace` and `tailCoarsen` `hsCoarsen`'s
 * with A.a.y = 0 (a coarse level's own faces, its series kept as it goes). The same expressions in the same
 * order give the same bits, and `npm run onepass` holds them to it: the
 * thin solve's pressure after a step, one pass against level by level, must
 * be equal bit for bit on the lab's plate (scripts/onepass.mjs).
 *
 * Where the levels live. The tail's levels share four buffers, the top
 * tail level at offset 0 and each next one after it (fluid/core.ts and
 * fluid/fields.ts size them): the top level's `mg` p and b, `hsMobC` and
 * `hsFaceC`. So the per-level kernels above the tail, which bind those
 * buffers whole and touch only their first n² (2n² for faces), restrict into
 * and prolong out of the top tail level as they always have, and the old
 * projection's `vcycle`, which shares the `mg` buffers, sees no change.
 */

/** The largest level, in cells a side, the one pass takes (fluid/passes.ts, hsCycle). */
export const ONE_PASS_N = 48;
/** Threads in the one pass's single workgroup: the core limit, 256. */
export const ONE_PASS_GROUP = 256;
/** The most tail levels a kernel keeps sizes for: 48 halves to 4 in four steps, so 8 is room to spare. */
const ONE_PASS_LEVELS = 8;

export function thinCoarseKernels(HEAD: string, COMMON: string): Record<string, string> {
  /*
    The tail's sizes and offsets, from the top level's n and how many levels
    there are (A.a.x, A.a.y). Each level is half the one above, rounding up
    (fluid/core.ts, the levels), and starts where the one above ends. Every
    value here comes from the uniform args, so every loop over levels is
    uniform control flow and may hold a barrier.
  */
  const LEVELS = /* wgsl */ `
fn tailLevels(n0: i32, count: i32) -> array<vec2i, ${ONE_PASS_LEVELS}> {
  var lv: array<vec2i, ${ONE_PASS_LEVELS}>;
  var n = n0;
  var o = 0;
  for (var k = 0; k < count; k++) {
    lv[k] = vec2i(n, o);
    o += n * n;
    n = (n + 1) / 2;
  }
  return lv;
}
`;

  /*
    hsCoarsen's fineFace on a level at cell offset o (its faces at 2o).
    tailFace is fineFace with A.a.y = 0: a coarse level reads its own faces.
  */
  const FACES = /* wgsl */ `
fn tailFace(o: i32, x: i32, y: i32, axis: i32, n: i32) -> f32 {
  let qx = x + select(0, 1, axis == 0);
  let qy = y + select(0, 1, axis == 1);
  if (!hsIn(x, y, n) || !hsIn(qx, qy, n)) { return 0.0; }
  return F[2 * o + axis * n * n + x + y * n];
}
`;

  /*
    Why every helper below has one call site, and the V-cycle is one loop
    of numbered phases rather than loops of sweeps. The lab's software
    WebGPU (SwiftShader) inlines every call and turns every barrier inside a
    loop into a resumable point; written as the dispatches are, a sweep
    called six times and the residual four, this kernel took the lab's 16 GB
    to compile and the device was lost (the same limit PLAN 47z-1f met in
    the plate's shader). So a phase number is decoded, uniformly, into what
    to do and on which level, and each kind of phase is one call: the same
    phases in the same order, the same arithmetic, the same bits. A sum of
    four is kept left to right from its first term (not from 0.0, which
    would turn a −0 into +0), as hsRestrict's a + b + c + d is.
  */
  return {
    /*
      One kernel for both jobs, so an opening compiles one more pipeline and
      not two (a compile is about a fifth of a second on a cold Mac whatever
      it does, \`gpu/prepare.ts\`). A.b.x picks, one uniform branch:

      1, the tail's faces and rims below its top level, once a step after
      hsCoarsen has built the top one (fluid/passes.ts, thinProject).

      0, one V-cycle of the tail, from its top level down and back, as
      hsCycle runs it level by level: the top level's pressure zeroed (the
      caller's mgZero, folded in), then on each level but the last its
      sweeps, its residual summed onto the next level's right-hand side and
      the next level's pressure zeroed; the last level's sixteen sweeps; then
      on the way up each level's correction prolonged and its sweeps again.

      A.a = (the top tail level's n, the tail's level count, MG_SWEEPS,
      MG_COARSE_SWEEPS).
    */
    hsTail: `${HEAD}${COMMON}
@group(0) @binding(2) var<storage, read_write> P: array<f32>;
@group(0) @binding(3) var<storage, read_write> B: array<f32>;
@group(0) @binding(4) var<storage, read_write> C: array<f32>;
@group(0) @binding(5) var<storage, read_write> F: array<f32>;
${LEVELS}${FACES}
// hsCoarsen onto the level at (oc, nc) from the one at (o, n): its faces as rows in series, its rim.
fn tailCoarsen(li: i32, o: i32, n: i32, oc: i32, nc: i32) {
  for (var i = li; i < nc * nc; i += ${ONE_PASS_GROUP}) {
    let x = 2 * (i % nc);
    let y = 2 * (i / nc);
    let ex = x + 3 < n;
    let ny = y + 3 < n;
    // east, then north: each the sum of two rows, each three fine faces in series.
    for (var axis = 0; axis < 2; axis++) {
      var sum = 0.0;
      for (var row = 0; row < 2; row++) {
        /*
          series(f₁, f₂, f₃, third) kept as it goes: ½/f₁, then + 1/f₂, then
          + ½/f₃ when the third face is there, in series's own order, so the
          same bits, and with no array of the three (the lab's compile).
        */
        let third = select(ny, ex, axis == 0);
        var acc = 0.0;
        var shut = false;
        for (var t = 0; t < 3; t++) {
          if (t == 2 && !third) { break; }
          let fx = x + select(row, t, axis == 0);
          let fy = y + select(t, row, axis == 0);
          let fv = tailFace(o, fx, fy, axis, n);
          if (fv <= 0.0) { shut = true; }
          let term = select(1.0, 0.5, t != 1) / fv;
          if (t == 0) { acc = term; } else { acc = acc + term; }
        }
        let r = select(1.0 / acc, 0.0, shut);
        if (row == 0) { sum = r; } else { sum = sum + r; }
      }
      F[2 * oc + axis * nc * nc + i] = sum;
    }
    let a = C[o + x + y * n];
    let b = select(1.0, C[o + x + 1 + y * n], x + 1 < n);
    let c = select(1.0, C[o + x + (y + 1) * n], y + 1 < n);
    let d = select(1.0, C[o + x + 1 + (y + 1) * n], x + 1 < n && y + 1 < n);
    let nOpen = select(0, 1, a < 0.0) + select(0, 1, b < 0.0) + select(0, 1, c < 0.0) + select(0, 1, d < 0.0);
    C[oc + i] = select(1.0, -1.0, nOpen >= 1);
  }
}
// hsRowSums on the level at offset o (faces at 2o).
fn tailRows(o: i32, x: i32, y: i32, n: i32) -> vec2f {
  let nn = n * n;
  let i = x + y * n;
  let fo = 2 * o;
  var f = array<f32, 4>(F[fo + i], 0.0, F[fo + nn + i], 0.0);
  var q = array<i32, 4>(i + 1, i - 1, i + n, i - n);
  if (x > 0) { f[1] = F[fo + i - 1]; }
  if (y > 0) { f[3] = F[fo + nn + i - n]; }
  var den = 0.0;
  var num = 0.0;
  for (var k = 0; k < 4; k++) {
    if (f[k] <= 0.0) { continue; }
    den += f[k];
    if (C[o + q[k]] >= 0.0) { num += f[k] * P[o + q[k]]; }
  }
  return vec2f(den, num);
}
/*
  One phase on the level at (o, n): kind 0 zeroes its pressure, 1 is a
  red-black half-sweep of the given parity (hsSmooth), 2 sums its residual
  onto the next level at (oc, nc) and zeroes that level's pressure
  (hsRestrict, mgZero), 3 adds the next level's correction (hsProlong).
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
      if (C[o + x + y * n] < 0.0) { P[o + x + y * n] = 0.0; continue; }
      let s = tailRows(o, x, y, n);
      P[o + x + y * n] = select(0.0, (B[o + x + y * n] + s.y) / s.x, s.x > 0.0);
    }
  } else if (kind == 2) {
    for (var i = li; i < nc * nc; i += ${ONE_PASS_GROUP}) {
      let x0 = 2 * (i % nc);
      let y0 = 2 * (i / nc);
      var sum = 0.0;
      for (var d = 0; d < 4; d++) {
        let x = x0 + (d & 1);
        let y = y0 + (d >> 1);
        var r = 0.0;
        if (hsIn(x, y, n) && C[o + x + y * n] >= 0.0) {
          let s = tailRows(o, x, y, n);
          r = B[o + x + y * n] - (s.x * P[o + x + y * n] - s.y);
        }
        if (d == 0) { sum = r; } else { sum = sum + r; }
      }
      B[oc + i] = sum;
      P[oc + i] = 0.0;
    }
  } else {
    for (var i = li; i < n * n; i += ${ONE_PASS_GROUP}) {
      if (C[o + i] < 0.0) { continue; }
      let x = i % n;
      let y = i / n;
      let c = (vec2f(f32(x), f32(y)) + 0.5) * 0.5 - 0.5;
      let c0 = vec2i(floor(c));
      let f = c - vec2f(c0);
      var e = array<f32, 4>(0.0, 0.0, 0.0, 0.0);
      for (var t = 0; t < 4; t++) {
        let ex = clamp(c0.x + (t & 1), 0, nc - 1);
        let ey = clamp(c0.y + (t >> 1), 0, nc - 1);
        e[t] = P[oc + ex + ey * nc];
      }
      P[o + i] = P[o + i] + mix(mix(e[0], e[1], f.x), mix(e[2], e[3], f.x), f.y);
    }
  }
}
@compute @workgroup_size(${ONE_PASS_GROUP})
fn main(@builtin(local_invocation_index) lu: u32) {
  let li = i32(lu);
  let count = i32(A.a.y);
  let last = count - 1;
  let lv = tailLevels(i32(A.a.x), count);
  if (A.b.x > 0.5) {
    for (var k = 0; k < last; k++) {
      tailCoarsen(li, lv[k].y, lv[k].x, lv[k + 1].y, lv[k + 1].x);
      storageBarrier();
    }
    return;
  }
  /*
    The V-cycle's phases, numbered: the top level's zero; on each level
    but the last, 2·sweeps half-sweeps and the restriction (a level's
    "down"); the last level's 2·coarse half-sweeps; then on each level from
    the last but one up, the prolongation and 2·sweeps half-sweeps.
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
}
