/**
 * The thin gap's pressure solve as a Krylov method around the V-cycle
 * (PLAN 48t-9): flexible conjugate gradients, one direction kept (FCG(1),
 * Notay 2000), with each V-cycle as the preconditioner. One pipeline,
 * `hsKrylov`, six stages selected by `A.a.y`, driven by fluid/thinSolve.ts.
 *
 * What was reported. The chemical garden's walls are glass grown into the
 * gap: where they stand the gap is nearly shut, and the drag through it is
 * the gap's own, h²/12μ, at a fraction of the open plate's. Its mobility,
 * `GARDEN_LN_DRAG` (lib/garden.ts), was meant to be a thousand times the
 * open plate's drag and was held at four hundred, because at a thousand
 * `npm run gardenpump` piled liquid up behind the walls (the field's worst
 * cell at 1.88 of its start at seven hundred). At four hundred the walls
 * leak: `npm run garden` line 4 read 0.236 against its bar of 0.2, and with
 * 2, 8 and 32 V-cycles a step it read 0.236, 0.218 and 0.215. The leak is
 * the drag, not the solve; the pile-up at a thousand was the solve.
 *
 * Why the V-cycle fails there. Multigrid makes a coarse cell of four fine
 * ones and averages their mobility. A wall one cell thick, a thousand times
 * stiffer than what is round it, averages into a coarse cell that is
 * neither: the coarse grid cannot see the wall, so its correction pushes
 * pressure straight through it, and the fine smoother has to take that back
 * one cell at a time. Each cycle still cuts the error, but by a factor near
 * one for the few smooth shapes that live on either side of a wall (a
 * pocket's pressure against its neighbour's), and a few cycles a step leave
 * those shapes unsolved. An unsolved pressure is a flow that does not
 * conserve liquid: the pocket fills. More cycles, more sweeps and a
 * prolongation that knows about walls were tried (the handoff's "Failed").
 *
 * Why conjugate gradients round it. A Krylov method takes each cycle's
 * correction as a direction, not a step, and chooses how far to go along it
 * from the solve's own energy, and it keeps the last direction so that the
 * next one does not undo it. The few slow shapes the V-cycle cannot reach
 * are exactly what that fixes: a handful of bad eigenvalues cost a handful
 * of iterations, where the V-cycle alone pays for them on every step. The
 * operator is symmetric and positive on the solved cells (hsEdge is the same
 * face from either side; a cell held at the rim's zero only adds to its own
 * diagonal), so conjugate gradients is the method. It is flexible (the β
 * below is Polak–Ribière's, z·A d against d·A d, not z·r) because a
 * red-black V-cycle is not a symmetric preconditioner, and FCG keeps its
 * guarantee with one that is not.
 *
 * What each step guarantees. The step is x + α·d with d = z + β·d′ (z the
 * V-cycle's correction, d′ the last direction), β making d A-conjugate to
 * d′ and α the least energy along d. The last step left its residual
 * orthogonal to d′, so x + α·d is the least energy over x + span{z, d′},
 * and that span holds the V-cycle's own step (α = 1, β = 0). So a step is
 * never further from the answer, in the energy, than the V-cycle it
 * replaces would have been from the same start. The energy, not the
 * residual, for the reason thinWarm gives: the residual barely sees a
 * smooth error, and the smooth errors are the ones that move liquid.
 *
 * How it is laid out. The V-cycle (fluid/passes.ts hsCycle) solves on the
 * pressure in place, so it is not rebound: it is affine, V(x) = x + B(b −
 * A x), and run on x it leaves x + z. `pr` keeps x (the start, bound where
 * hsSums0 reads its neighbours, so the residual is the smoother's own), the
 * pressure `pv` holds V(x), and z = pv − pr wherever the cell is solved.
 * `dd` keeps the last direction between iterations (and between steps,
 * where it is never read: the first iteration of a step takes β = 0 by
 * `A.a.z`, a select, so a stale or non-finite d′ cannot leak in as 0·NaN).
 *
 * Stages (`A.a.y`), each one dispatch:
 *   0 `pr` = `pv`: keep the warm start as x.
 *   1 each workgroup's share of z·A d′, by faces.
 *   2 one workgroup adds those and writes β.
 *   3 each workgroup's share of d·r (by cells, r = b − A x from hsSums0)
 *     and of d·A d (by faces), with d = z + β·d′ formed where it is read.
 *   4 one workgroup adds those and writes α and d·A d (the next β's).
 *   5 every cell: d, then x + α·d into both `pv` (the solve's pressure,
 *     which hsGradient reads) and `pr`, and d into `dd`.
 * `A.a.x` is the open edge (faces off the grid to the open rim's air, as
 * hsSums0's openWall and thinWarm's energy). Any sum that is not finite, or
 * a d·A d that is not positive, falls back to the V-cycle's own step (x
 * takes V(x), stage 4 leaving 0 in the flag after α) and no memory of the
 * direction (d and d·A d kept as 0, so the next β is 0): at worst a step is
 * the plain V-cycle the solve ran before, never a step of nothing.
 */
import { WARM_GROUPS } from './thinWarm';

/** Floats each workgroup leaves in the Krylov buffer: its share of the stage's one or two sums. */
export const KRYLOV_STRIDE = 2;
/** Where the reductions leave β, α, d·A d and the flag, after the groups' shares. */
export const KRYLOV_AT = KRYLOV_STRIDE * WARM_GROUPS;
/** Floats in the Krylov buffer: the groups' shares, β, α, d·A d and whether α was taken. */
export const KRYLOV_FLOATS = KRYLOV_AT + 4;

export function thinKrylovKernels(HEAD: string, COMMON: string, ROWS0: string): Record<string, string> {
  return {
    hsKrylov: `${HEAD}${COMMON}
@group(0) @binding(2) var dv: texture_2d<f32>;
@group(0) @binding(3) var<storage, read_write> pr: array<f32>;
@group(0) @binding(4) var<storage, read> mob: array<f32>;
@group(0) @binding(5) var<storage, read_write> pv: array<f32>;
@group(0) @binding(6) var<storage, read_write> dd: array<f32>;
@group(0) @binding(7) var<storage, read> wetJump: array<f32>;
@group(0) @binding(8) var<storage, read_write> kr: array<f32>;
${ROWS0}
/* β as the stages after stage 2 read it. */
fn beta() -> f32 { return kr[${KRYLOV_AT}u]; }
/*
  The new direction at packed cell j of a solved cell: z + β·d′, or z alone
  on a step's first iteration (\`A.a.z\`), where d′ is never read, so a stale
  one cannot come in as 0·NaN.
*/
fn dirAt(j: i32, b: f32) -> f32 {
  let z = pv[j] - pr[j];
  if (A.a.z > 0.5) { return z; }
  return z + b * dd[j];
}
/*
  uᵀA v by faces, as thinWarm's energy(): each face between two solved cells
  once (toward +x and +y) as M_f Δu Δv, and each face to a cell held at the
  rim's zero, or off the grid to the open rim, as M_f u v. Stage 1 pairs z
  with d′, stage 3 the new d with itself.
*/
fn faces(x: i32, y: i32, n: i32, mi: f32, ui: f32, vi: f32, mode: i32, b: f32) -> f32 {
  var e = 0.0;
  var o = array<vec2i, 4>(vec2i(1, 0), vec2i(0, 1), vec2i(-1, 0), vec2i(0, -1));
  for (var k = 0; k < 4; k++) {
    let q = vec2i(x, y) + o[k];
    if (!hsIn(q.x, q.y, n)) {
      if (A.a.x > 0.5 && !hsRimDirPinned(x + y * n, hsDirBit(o[k]), n)) { e += hsHarm(mi, 55.0 * mi) * ui * vi; }
      continue;
    }
    let mn = mob[q.x + q.y * n];
    let f = hsEdge(mi, mn, x + y * n, q.x + q.y * n, n);
    if (mn < 0.0) { e += f * ui * vi; }
    else if (k < 2 && mn > 0.0) {
      let j = hsPacked(q.x, q.y, n);
      var uj = pv[j] - pr[j];
      var vj = dd[j];
      if (mode == 3) { uj = dirAt(j, b); vj = uj; }
      e += f * (ui - uj) * (vi - vj);
    }
  }
  return e;
}
var<workgroup> pa: array<vec2f, 64>;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) li: u32, @builtin(workgroup_id) wg: vec3u) {
  let mode = i32(A.a.y);
  let n = i32(S.n);
  /*
    The per-cell stages return nothing early (an invocation's return would
    leave the reductions' barriers below in non-uniform control flow); the
    reductions take the else.
  */
  if (mode == 0 || mode == 5) {
    let i = i32(id.x);
    if (i < n * n && mode == 0) { pr[i] = pv[i]; }
    if (i < n * n && mode == 5) {
      let j = hsPacked(i % n, i / n, n);
      var d = 0.0;
      var p = pv[j];
      if (mob[i] > 0.0 && kr[${KRYLOV_AT}u + 3u] > 0.5) {
        d = dirAt(j, beta());
        p = pr[j] + kr[${KRYLOV_AT}u + 1u] * d;
      }
      pv[j] = p;
      pr[j] = p;
      dd[j] = d;
    }
  } else {
    var v = vec2f(0.0);
    if (mode == 1 || mode == 3) {
      let b = beta();
      for (var i = i32(id.x); i < n * n; i += ${WARM_GROUPS * 64}) {
        let mi = mob[i];
        if (mi <= 0.0) { continue; }
        let x = i % n;
        let y = i / n;
        let j = hsPacked(x, y, n);
        if (mode == 1) {
          v.x += faces(x, y, n, mi, pv[j] - pr[j], dd[j], 1, 0.0);
        } else {
          let d = dirAt(j, b);
          let s = hsSums0(x, y, n, mi, A.a.x > 0.5);
          if (s.x > 0.0) { v.x += d * (textureLoad(dv, vec2i(x, y), 0).r - (s.x * pr[j] - s.y)); }
          v.y += faces(x, y, n, mi, d, d, 3, b);
        }
      }
    } else {
      for (var k = li; k < ${WARM_GROUPS}u; k += 64u) {
        v += vec2f(kr[${KRYLOV_STRIDE}u * k], kr[${KRYLOV_STRIDE}u * k + 1u]);
      }
    }
    /* A workgroup's 64 entries added in a tree; every thread reaches every barrier. */
    pa[li] = v;
    workgroupBarrier();
    for (var k = 32u; k > 0u; k = k >> 1u) {
      if (li < k) { pa[li] += pa[li + k]; }
      workgroupBarrier();
    }
    let t = pa[0];
    if (li == 0u) {
      if (mode == 1 || mode == 3) {
        kr[${KRYLOV_STRIDE}u * wg.x] = t.x;
        kr[${KRYLOV_STRIDE}u * wg.x + 1u] = t.y;
      } else if (mode == 2) {
        let last = kr[${KRYLOV_AT}u + 2u];
        var b = 0.0;
        if (abs(t.x) < 1e30 && last > 0.0 && last < 1e30) { b = -t.x / last; }
        kr[${KRYLOV_AT}u] = select(0.0, b, abs(b) < 1e6);
      } else {
        var a = 0.0;
        if (abs(t.x) < 1e30 && t.y > 0.0 && t.y < 1e30) { a = t.x / t.y; }
        let ok = abs(a) < 1e6;
        kr[${KRYLOV_AT}u + 1u] = select(0.0, a, ok);
        kr[${KRYLOV_AT}u + 2u] = select(0.0, t.y, ok);
        kr[${KRYLOV_AT}u + 3u] = select(0.0, 1.0, ok);
      }
    }
  }
}`,
  };
}
