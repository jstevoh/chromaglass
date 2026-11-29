/**
 * The surface height's levelling, its coarse levels in one pass (PLAN H2c-1,
 * beside the thin solve's in thinCoarse.ts): every level of the levelling's
 * multigrid at `ONE_PASS_N` cells a side or fewer, solved by one workgroup
 * in one dispatch, where they were a dispatch a sweep, a restriction and a
 * prolongation each (gpu/surfaceHeight.ts, step).
 *
 * What was counted. The levelling is two V-cycles a level substep on 8
 * levels at 768², 74 dispatches a cycle; on the levels of 48² or less that
 * is 50 a cycle and three prop coarsenings, about 103 a substep (two
 * substeps when the step is longer than a fiftieth of a second). A 6²
 * sweep is 18 cells; the dispatch costs an M-series laptop about 10 to 14.5 µs whatever
 * it holds (research 03-speedup-assumptions.md).
 *
 * The arithmetic is the per-level kernels', written with an offset into the
 * level's place in a shared buffer: `tailCoarsen` is surfaceCoarsenProp,
 * `tailSmooth` surfaceSmooth, `tailRestrict` surfaceRestrict,
 * `tailProlong` surfaceProlong, the same expressions in the same order (one
 * call site each, wgsl/thinCoarse.ts says why), so
 * the same bits; `npm run onepass` holds the levelled height to it. Each
 * level's dx is the f32 the CPU writes for it (`T.dx`, written once, as
 * `uni` would write PLATE_METRES / n), not one worked out here, where an
 * f32 division could round the other way. The step's dt is the top tail
 * level's uniform's, the one every level's shares.
 *
 * Where the levels live: the top tail level's state and prop buffers hold
 * the levels below it, each after the one above (surfaceHeight.ts sizes
 * them), so the kernels above the tail, which bind those buffers whole and
 * touch only their first n², restrict into and prolong out of it unchanged.
 */

import { ONE_PASS_GROUP } from './thinCoarse';

/** The most tail levels `T.dx` has room for. */
export const SURFACE_TAIL_LEVELS = 8;

export function surfaceTailKernel(PARAMS: string): string {
  return /* wgsl */ `
${PARAMS}
/*
  a = (levels in the tail, 1 to coarsen the props or 0 for a V-cycle,
  sweeps a level, sweeps at the coarsest); dx = each tail level's dx, four
  to a vec4, the top level first.
*/
struct Tail {
  a: vec4f,
  dx: array<vec4f, ${SURFACE_TAIL_LEVELS / 4}>,
};
@group(0) @binding(1) var<storage, read_write> state: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> prop: array<vec4f>;
@group(0) @binding(3) var<uniform> T: Tail;

fn tailDx(k: i32) -> f32 { return T.dx[k / 4][k % 4]; }
// Each level's n and its offset: half the one above, rounding down (surfaceHeight.ts, the levels).
fn tailLevels(n0: i32, count: i32) -> array<vec2i, ${SURFACE_TAIL_LEVELS}> {
  var lv: array<vec2i, ${SURFACE_TAIL_LEVELS}>;
  var n = n0;
  var o = 0;
  for (var k = 0; k < count; k++) {
    lv[k] = vec2i(n, o);
    o += n * n;
    n = n / 2;
  }
  return lv;
}

// surfaceCoarsenProp, fine level (fo, nf) onto coarse (oc, nc).
fn tailCoarsen(li: i32, fo: i32, nf: i32, oc: i32, nc: i32) {
  for (var k = li; k < nc * nc; k += ${ONE_PASS_GROUP}) {
    let ic = k % nc;
    let jc = k / nc;
    let i0 = 2 * ic;
    let j0 = 2 * jc;
    let i1 = min(i0 + 1, nf - 1);
    let j1 = min(j0 + 1, nf - 1);
    let sum = prop[fo + j0 * nf + i0] + prop[fo + j0 * nf + i1]
            + prop[fo + j1 * nf + i0] + prop[fo + j1 * nf + i1];
    prop[oc + jc * nc + ic] = 0.25 * sum;
  }
}

// surfaceSmooth, one red-black half-sweep of the level at offset o.
fn tailSmooth(li: i32, o: i32, n: i32, dx: f32, parity: i32) {
  let halfN = n / 2;
  for (var k = li; k < n * halfN; k += ${ONE_PASS_GROUP}) {
    let j = k / halfN;
    let i = (k % halfN) * 2 + ((j + parity) & 1);
    let c = o + j * n + i;
    let prC = prop[c];
    let Mc = prC.x;
    let dx2 = dx * dx;
    let sx = prC.y / dx2;
    let rhoG = prC.z;
    let sc = U.dt / dx2;

    var mE = 0.0; var pE = 0.0;
    var mW = 0.0; var pW = 0.0;
    var mN = 0.0; var pN = 0.0;
    var mS = 0.0; var pS = 0.0;
    if (i + 1 < n) { mE = sc * faceM(Mc, prop[c + 1].x); pE = state[c + 1].y; }
    if (i - 1 >= 0) { mW = sc * faceM(Mc, prop[c - 1].x); pW = state[c - 1].y; }
    if (j + 1 < n) { mN = sc * faceM(Mc, prop[c + n].x); pN = state[c + n].y; }
    if (j - 1 >= 0) { mS = sc * faceM(Mc, prop[c - n].x); pS = state[c - n].y; }

    let hE = state[o + j * n + min(i + 1, n - 1)].x;
    let hW = state[o + j * n + max(i - 1, 0)].x;
    let hN = state[o + min(j + 1, n - 1) * n + i].x;
    let hS = state[o + max(j - 1, 0) * n + i].x;

    let rhs = state[c];
    let sumM = mE + mW + mN + mS;
    let b1 = rhs.z + mE * pE + mW * pW + mN * pN + mS * pS;
    let b2 = rhs.w + sx * (hE + hW + hN + hS);
    let a21 = 4.0 * sx + rhoG;
    let det = 1.0 + sumM * a21;
    state[c].x = (b1 + sumM * b2) / det;
    state[c].y = (a21 * b1 - b2) / det;
  }
}

// surfaceRestrict, the fine level (fo, nf, dx) onto the coarse (oc, nc).
fn tailRestrict(li: i32, fo: i32, nf: i32, dx: f32, oc: i32, nc: i32) {
  for (var k = li; k < nc * nc; k += ${ONE_PASS_GROUP}) {
    let ic = k % nc;
    let jc = k / nc;
    let dx2 = dx * dx;
    let sc = U.dt / dx2;

    var sumRh = 0.0;
    var sumRp = 0.0;
    for (var dy = 0; dy < 2; dy++) {
      for (var dxi = 0; dxi < 2; dxi++) {
        let i = 2 * ic + dxi;
        let j = 2 * jc + dy;
        if (i < nf && j < nf) {
          let c = fo + j * nf + i;
          let sf = state[c];
          let pf = prop[c];
          let Mc = pf.x;
          let sx = pf.y / dx2;
          let rhoG = pf.z;
          var divMp = 0.0;
          if (i + 1 < nf) { divMp += sc * faceM(Mc, prop[c + 1].x) * (state[c + 1].y - sf.y); }
          if (i - 1 >= 0) { divMp += sc * faceM(Mc, prop[c - 1].x) * (state[c - 1].y - sf.y); }
          if (j + 1 < nf) { divMp += sc * faceM(Mc, prop[c + nf].x) * (state[c + nf].y - sf.y); }
          if (j - 1 >= 0) { divMp += sc * faceM(Mc, prop[c - nf].x) * (state[c - nf].y - sf.y); }
          let hE = state[fo + j * nf + min(i + 1, nf - 1)].x;
          let hW = state[fo + j * nf + max(i - 1, 0)].x;
          let hN = state[fo + min(j + 1, nf - 1) * nf + i].x;
          let hS = state[fo + max(j - 1, 0) * nf + i].x;
          sumRh += sf.z - (sf.x - divMp);
          sumRp += sf.w - ((4.0 * sx + rhoG) * sf.x - sx * (hE + hW + hN + hS) - sf.y);
        }
      }
    }
    state[oc + jc * nc + ic] = vec4f(0.0, 0.0, 0.25 * sumRh, 0.25 * sumRp);
  }
}

// surfaceProlong, the coarse level's correction onto the fine.
fn tailProlong(li: i32, fo: i32, nf: i32, oc: i32, nc: i32) {
  for (var k = li; k < nf * nf; k += ${ONE_PASS_GROUP}) {
    let i = k % nf;
    let j = k / nf;
    let ic = min(i >> 1, nc - 1);
    let jc = min(j >> 1, nc - 1);
    let cor = state[oc + jc * nc + ic];
    let c = fo + j * nf + i;
    state[c].x += cor.x;
    state[c].y += cor.y;
  }
}

/*
  One phase (wgsl/thinCoarse.ts says why one call site each, and one loop
  of numbered phases): kind 1 a half-sweep of the level at (o, n, dx), 2 its
  restriction onto (oc, nc), 3 the prolongation of (oc, nc) onto it.
*/
fn tailPhase(li: i32, kind: i32, o: i32, n: i32, dx: f32, parity: i32, oc: i32, nc: i32) {
  if (kind == 1) { tailSmooth(li, o, n, dx, parity); }
  else if (kind == 2) { tailRestrict(li, o, n, dx, oc, nc); }
  else { tailProlong(li, o, n, oc, nc); }
}

@compute @workgroup_size(${ONE_PASS_GROUP})
fn main(@builtin(local_invocation_index) lu: u32) {
  let li = i32(lu);
  let count = i32(T.a.x);
  let last = count - 1;
  let lv = tailLevels(i32(U.n), count);
  if (T.a.y > 0.5) {
    for (var k = 0; k < last; k++) {
      tailCoarsen(li, lv[k].y, lv[k].x, lv[k + 1].y, lv[k + 1].x);
      storageBarrier();
    }
    return;
  }
  // As surfaceHeight.ts's vcycle: on each level but the last 2·sweeps half-sweeps and the restriction, the last's 2·coarse, then up: prolong, 2·sweeps.
  let sweeps = i32(T.a.z);
  let per = 2 * sweeps + 1;
  let down = last * per;
  let bottom = 2 * i32(T.a.w);
  for (var q = 0; q < down + bottom + down; q++) {
    var kind = 1;
    var k = 0;
    var parity = 0;
    if (q < down) {
      k = q / per;
      let r = q % per;
      kind = select(2, 1, r < 2 * sweeps);
      parity = r & 1;
    } else if (q < down + bottom) {
      k = last;
      parity = (q - down) & 1;
    } else {
      let q3 = q - down - bottom;
      k = last - 1 - q3 / per;
      let r = q3 % per;
      kind = select(1, 3, r == 0);
      parity = (r - 1) & 1;
    }
    let kn = min(k + 1, last);
    tailPhase(li, kind, lv[k].y, lv[k].x, tailDx(k), parity, lv[kn].y, lv[kn].x);
    storageBarrier();
  }
}
`;
}
