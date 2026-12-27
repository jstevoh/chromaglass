/**
 * The momentum carry closed on the dish: −∇²Φ = ∇×δ solved inside the step
 * that asks for it (PLAN 62-2f). `carryMomentum` in gpu/fluid/cover.ts says
 * what δ is and why the dish closes it; gpu/fluid/carryClose.ts lays these
 * dispatches out and says why the solve has to finish, and what happened to
 * a loud song while it did not.
 *
 * The method is a multigrid V-cycle, begun from zero every step. Its grids
 * are the lift's (m on a side, `liftGrid`), then half that, rounding up, down
 * to four, packed one after the other in two buffers: P, the Φ of each, and
 * B, its right-hand side. The kernels differ from the thin gap's own
 * multigrid (wgsl/thinGap.ts) in having one coefficient everywhere, so there
 * are no faces to keep, and in holding Φ = 0 on a round wall.
 *
 * The wall, on every grid at the same place. A coarse grid cannot step round
 * the dish the way the finest does: at eight cells across, a wall moved to
 * the nearest cell is an eighth of the plate out. Measured on paper-sized
 * sources (256², one cycle, the error left in the flow's energy): with each
 * grid's wall at its own nearest cell a curl spread over the dish kept 30% of
 * its error a cycle and one along the rim 52%, and the answer came out up to
 * 39% too strong, which is a carry that adds speed. So a coarse cell beside
 * the wall counts how far off the wall really is: a neighbour past it holds
 * no liquid and the wall stands at t of a cell, so its face pulls Φ to zero
 * 1/t times as hard as a whole cell's would (the straight line from Φ here to
 * 0 there). The same two sources then kept 6% and 15%, and no answer came out
 * more than its true strength. The finest grid keeps the plain rule its
 * readers use (`LIFT_GRID`, a cell past the wall is zero), and the coarse
 * grids' wall stands half a cell of it outside its last wet cell's limit.
 *
 * The order of the sweeps is a mirror: red then black on the way down, black
 * then red on the way up, so a cycle treats Φ's two colours alike.
 */
import { OPEN_RIM } from '../../../lib/turntable';
import { BILERP_N, HEAD, W } from './shared';

/** The largest level, in cells a side, that the one-dispatch tail takes: the thin solve's (ONE_PASS_N, wgsl/thinCoarse.ts), for the same reason. */
export const CARRY_TAIL_N = 48;
/** Red-black sweeps on the coarsest grid, four to seven cells a side. */
const CARRY_LAST_SWEEPS = 4;

/*
  One cell of one phase, for the level kernel and the tail alike. A level is
  (n, o, w): its cells a side, where it starts in P and B, and its cell's
  width as a share of the plate, which for a grid rounded up from an odd one
  is not 1/n. `fine` is whether it is the lift's own grid.
*/
const LEVEL = /* wgsl */ `
@group(0) @binding(2) var<storage, read_write> P: array<f32>;
@group(0) @binding(3) var<storage, read_write> B: array<f32>;
struct Grid { n: i32, o: i32, w: f32, fine: bool }
const TURN = array<vec2i, 4>(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1));
// r under which a cell's middle is in the dish (LIFT_GRID's), and the wall itself: m is the lift's grid.
fn wetR(m: f32) -> f32 { return ${OPEN_RIM.toFixed(2)} - 3.0 / m; }
fn wallR(m: f32) -> f32 { return ${OPEN_RIM.toFixed(2)} - 2.5 / m; }
fn wet(q: vec2i, g: Grid, m: f32) -> bool {
  return q.x >= 0 && q.y >= 0 && q.x < g.n && q.y < g.n && length((vec2f(q) + 0.5) * g.w - 0.5) < wetR(m);
}
// The row's diagonal, and its neighbours' Φ summed.
fn rowOf(q: vec2i, g: Grid, m: f32) -> vec2f {
  var s = vec2f(0.0);
  for (var k = 0; k < 4; k++) {
    let t = TURN[k];
    let b = q + t;
    if (wet(b, g, m)) { s += vec2f(1.0, P[g.o + b.x + b.y * g.n]); continue; }
    if (g.fine) { s.x += 1.0; continue; }
    // How far the wall is along this row or column, in cells: a quarter at least, one at most.
    let c = (vec2f(q) + 0.5) * g.w - 0.5;
    let along = dot(c, vec2f(t));
    let across = dot(c, vec2f(vec2i(-t.y, t.x)));
    let r = wallR(m);
    s.x += 1.0 / clamp((sqrt(max(0.0, r * r - across * across)) - along) / g.w, 0.25, 1.0);
  }
  return s;
}
fn sweepCell(q: vec2i, g: Grid, m: f32) {
  if (!wet(q, g, m)) { return; }
  let i = g.o + q.x + q.y * g.n;
  let s = rowOf(q, g, m);
  P[i] = (B[i] + s.y) / s.x;
}
// The i-th cell of one colour, half of each row rounded up.
fn sweepAt(i: i32, parity: i32, g: Grid, m: f32) {
  let half = (g.n + 1) / 2;
  let y = i / half;
  let x = 2 * (i % half) + ((y + parity) & 1);
  if (x < g.n && y < g.n) { sweepCell(vec2i(x, y), g, m); }
}
// What the finer grid has not solved, summed onto the coarser one's cell (B is h²ω, so the four add), and its Φ begun at zero.
fn downAt(i: i32, g: Grid, c: Grid, m: f32) {
  if (i >= c.n * c.n) { return; }
  let q = vec2i(i % c.n, i / c.n);
  var sum = 0.0;
  if (wet(q, c, m)) {
    for (var k = 0; k < 4; k++) {
      let f = 2 * q + vec2i(k & 1, k >> 1);
      if (!wet(f, g, m)) { continue; }
      let j = g.o + f.x + f.y * g.n;
      let s = rowOf(f, g, m);
      sum += B[j] - (s.x * P[j] - s.y);
    }
  }
  B[c.o + i] = sum;
  P[c.o + i] = 0.0;
}
// The coarser grid's Φ added, bilinear between its cells' middles; past the wall it is zero, as it is stored.
fn upAt(i: i32, g: Grid, c: Grid, m: f32) {
  if (i >= g.n * g.n) { return; }
  let q = vec2i(i % g.n, i / g.n);
  if (!wet(q, g, m)) { return; }
  let a = q / 2;
  let d = 2 * (q & vec2i(1)) - 1;
  var sum = 0.0;
  for (var k = 0; k < 4; k++) {
    let e = a + d * vec2i(k & 1, k >> 1);
    if (e.x < 0 || e.y < 0 || e.x >= c.n || e.y >= c.n) { continue; }
    sum += select(3.0, 1.0, (k & 1) == 1) * select(3.0, 1.0, k > 1) * P[c.o + e.x + e.y * c.n];
  }
  P[g.o + i] += sum / 16.0;
}
`;

export const CARRY_CLOSE_KERNELS: Record<string, string> = {
  /*
    The curl of the step's momentum carry on the lift's grid, B of the
    finest level, with Φ begun at zero: h²ω, ω = ∂v/∂x − ∂u/∂y by
    differences a lift cell apart, in the units carryFlow's ∇⊥ undoes.
    A.a = (m, 0, 0, 0).
  */
  carrySource: `${HEAD}${BILERP_N}
@group(0) @binding(2) var carry: texture_2d<f32>;
@group(0) @binding(3) var<storage, read_write> P: array<f32>;
@group(0) @binding(4) var<storage, read_write> B: array<f32>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let m = i32(A.a.x);
  let k = i32(id.x);
  if (k >= m * m) { return; }
  let e = 1.0 / f32(m);
  let uv = (vec2f(vec2i(k % m, k / m)) + 0.5) * e;
  let dv = bilerpN(carry, uv + vec2f(e, 0.0), S.n).y - bilerpN(carry, uv - vec2f(e, 0.0), S.n).y;
  let du = bilerpN(carry, uv + vec2f(0.0, e), S.n).x - bilerpN(carry, uv - vec2f(0.0, e), S.n).x;
  let c = 0.5 * S.l * e * (dv - du);
  P[k] = 0.0;
  B[k] = select(0.0, c, finite1(c));
}`,

  /*
    One phase on one level. A.a = (n, o, w, finest), A.b = (the coarser
    level's n and o, m, the phase: 0 and 1 a sweep of that colour, 2 down
    to the coarser grid, 3 back up from it).
  */
  carryLevel: `${HEAD}${LEVEL}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let g = Grid(i32(A.a.x), i32(A.a.y), A.a.z, A.a.w > 0.5);
  let c = Grid(i32(A.b.x), i32(A.b.y), 2.0 * A.a.z, false);
  let kind = i32(A.b.w);
  let i = i32(id.x);
  if (kind < 2) { sweepAt(i, kind, g, A.b.z); } else if (kind == 2) { downAt(i, g, c, A.b.z); } else { upAt(i, g, c, A.b.z); }
}`,

  /*
    Every level of CARRY_TAIL_N cells a side or fewer in one dispatch of one
    workgroup, as the thin solve's are (wgsl/thinCoarse.ts says why: down
    there a dispatch is nearly all overhead). The same cells in the same
    order as carryLevel's, a barrier between phases.
    A.a = (n, o, w, finest) of the largest, A.b = (levels, 0, m, 0).
  */
  carryTail: `${HEAD}${LEVEL}
const THREADS = 256;
@compute @workgroup_size(256) fn main(@builtin(local_invocation_index) lu: u32) {
  let li = i32(lu);
  let m = A.b.z;
  let last = min(i32(A.b.x), 8) - 1;
  var g: array<Grid, 8>;
  g[0] = Grid(i32(A.a.x), i32(A.a.y), A.a.z, A.a.w > 0.5);
  for (var l = 1; l <= last; l++) {
    let a = g[l - 1];
    g[l] = Grid((a.n + 1) / 2, a.o + a.n * a.n, 2.0 * a.w, false);
  }
  for (var l = 0; l < last; l++) {
    let half = g[l].n * ((g[l].n + 1) / 2);
    for (var c = 0; c < 2; c++) {
    for (var i = li; i < half; i += THREADS) { sweepAt(i, c, g[l], m); }
    storageBarrier();
    }
    for (var i = li; i < g[l + 1].n * g[l + 1].n; i += THREADS) { downAt(i, g[l], g[l + 1], m); }
    storageBarrier();
  }
  let least = g[last].n * ((g[last].n + 1) / 2);
  for (var k = 0; k < ${2 * CARRY_LAST_SWEEPS}; k++) {
    for (var i = li; i < least; i += THREADS) { sweepAt(i, k & 1, g[last], m); }
    storageBarrier();
  }
  for (var l = last - 1; l >= 0; l--) {
    for (var i = li; i < g[l].n * g[l].n; i += THREADS) { upAt(i, g[l], g[l + 1], m); }
    storageBarrier();
    let half = g[l].n * ((g[l].n + 1) / 2);
    for (var c = 1; c >= 0; c--) {
    for (var i = li; i < half; i += THREADS) { sweepAt(i, c, g[l], m); }
    storageBarrier();
    }
  }
}`,

  /*
    ∇⊥Φ = (∂Φ/∂y, −∂Φ/∂x) added to the velocity, as stirFlow lays the
    stir's (stir.ts), in the plate's cells. A.a = (m, 0, 0, 0).
  */
  carryFlow: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var<storage, read> P: array<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba16float, write>;
fn cellOf(q: vec2i, m: i32) -> f32 {
  if (q.x < 0 || q.y < 0 || q.x >= m || q.y >= m) { return 0.0; }
  return P[q.x + q.y * m];
}
fn phiAt(uv: vec2f, m: i32) -> f32 {
  let g = uv * f32(m) - 0.5;
  let c = vec2i(floor(g));
  let f = g - vec2f(c);
  return mix(mix(cellOf(c, m), cellOf(c + vec2i(1, 0), m), f.x),
             mix(cellOf(c + vec2i(0, 1), m), cellOf(c + vec2i(1, 1), m), f.x), f.y);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let q = vec2i(id.xy);
  let v = textureLoad(vel, q, 0);
  let m = i32(A.a.x);
  let e = 1.0 / f32(m);
  let uv = uvOf(id);
  let dx = (phiAt(uv + vec2f(e, 0.0), m) - phiAt(uv - vec2f(e, 0.0), m)) * (0.5 * f32(m)) / S.l;
  let dy = (phiAt(uv + vec2f(0.0, e), m) - phiAt(uv - vec2f(0.0, e), m)) * (0.5 * f32(m)) / S.l;
  textureStore(dst, q, safeVel(vec4f(v.xy + vec2f(dy, -dx), v.z, v.w)));
}`,
};
