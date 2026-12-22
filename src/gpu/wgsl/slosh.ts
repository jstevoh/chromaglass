/**
 * The slosh dish on the GPU: two-layer shallow water, oil riding on water
 * (PLAN 18a-13a, 18a-13d). The physics, the scheme and why this scheme are in
 * `src/lib/slosh.ts`, whose `SloshDish` is the same arithmetic in TypeScript;
 * `npm run sloshgpu` steps the two side by side and holds these kernels to it
 * value for value. Read that file first: this one follows its order, kernel by
 * kernel, and says only what is particular to running it here.
 *
 * The state is two 64² rgba32float textures, the water (h − h₀, qx, qy, 0) and
 * the oil (ox, oy, h₁, 0), each in three copies: the step's start U⁰, the first
 * stage's U¹, and the stage being written. One kernel computes a cell's whole
 * update (the four faces' Riemann fluxes and the raft's push) and writes both
 * halves, so a step is two dispatches (Heun's two stages); a face shared by two
 * cells is solved once in each, which on 4096 cells is cheaper than a pass and a
 * texture of faces between them.
 *
 * Why the GPU at all, when the dish is 64² and the plate 384² and up: the oil's
 * share is the plate's mix (`sloshOil` reads it every frame, which on the CPU
 * would be a readback every frame), the plate draws the depth from `D` (18a-13c),
 * and two Riemann solves a face, two stages and seven steps a frame is about ten
 * million flops a frame, nothing here and several milliseconds of the frame
 * loop's thread there.
 *
 * The water's depth is stored as its departure from the rest depth h₀ (`depth`
 * turns it back), for the reason `SloshDish.hd` gives: a float32 depth rounds
 * away the dish's water, a hundred-thousandth of it in ten seconds of a slow
 * creep, and its departure from rest rounds many times finer.
 *
 * Which cells are in the dish is decided in integers, (2i + 1 − n)² + (2j + 1 −
 * n)² ≤ n², the same test the TypeScript makes, so the rim is the same cells in
 * both and not two roundings of a square root.
 */

const HEAD = /* wgsl */ `
struct Slosh {
  // dt, ax, ay, stage (1 or 2)
  a: vec4f,
  // g, r (the oil's density over the water's), the water's ν, the oil's μ (r ν₁)
  b: vec4f,
  // n, rest depth, lens thickness, the oil share's grid (0 for no oil)
  c: vec4f,
  // the dish's spin Ω (rad/s), its change Ω̇ (rad/s²), 0, 0: the turning frame's forces (lib/slosh.ts SloshDish.spin, PLAN 22n)
  s: vec4f,
  // the presses (lib/slosh.ts SLOSH_PRESSES): x, y, radius, depth (plate units, 0..1 across; plate widths of head)
  p: array<vec4f, 6>,
};
@group(0) @binding(0) var<uniform> S: Slosh;

const DRY: f32 = 5e-6;
const THIN: f32 = 1e-5;

fn nOf() -> i32 { return i32(S.c.x); }
// The water's depth from what is stored, its departure from rest (lib/slosh.ts SloshDish.syncDepth).
fn depth(w: vec4f) -> f32 { return max(0.0, S.c.y + w.x); }
fn inDish(i: i32, j: i32) -> bool {
  let n = nOf();
  if (i < 0 || j < 0 || i >= n || j >= n) { return false; }
  let a = 2 * i + 1 - n;
  let b = 2 * j + 1 - n;
  return a * a + b * b <= n * n;
}
// Merged cut-cell rim geometry (PLAN 22o; matches lib/slosh.ts cell by cell).
const DISH_R: f32 = 0.5;
fn faceFrac(c: f32, a: f32, b: f32) -> f32 {
  let d2 = DISH_R * DISH_R - c * c;
  if (d2 <= 0.0) { return 0.0; }
  let x = sqrt(d2);
  let lo = max(a, -x);
  let hi = min(b, x);
  return select(0.0, (hi - lo) / (b - a), hi > lo);
}
fn pressHead(p: vec4f, x: f32, y: f32) -> f32 {
  if (!(p.w > 0.0) || !(p.z > 0.0)) { return 0.0; }
  let d = length(vec2f(x - p.x, y - p.y)) / p.z;
  if (d >= 1.0) { return 0.0; }
  if (d <= 0.75) { return p.w; }
  let c = cos(0.5 * 3.14159265358979 * (d - 0.75) / 0.25);
  return p.w * c * c;
}
fn pressAt(x: f32, y: f32) -> f32 {
  var s = 0.0;
  for (var k = 0; k < 6; k++) { s += pressHead(S.p[k], x, y); }
  return s;
}
`;

/**
 * The rim's cut-cell geometry (PLAN 22o): which cells are cut, which inside
 * cell hosts each sliver outside the stair-step disc, and each host's merged
 * area and centroid. It is a function of the grid's size alone, so the
 * `sloshGeom` kernel works it out once, into two textures, and the step reads
 * them. Inlined into the step, as 22o first had it, every `base()` and
 * `slope()` call carried the box-circle moments (a four-point Gauss rule per
 * sliver) and the host search, and a face reads up to six of them: on the
 * software WebGPU the checks run on, `npm run sloshgpu`'s first frame had
 * not finished after six and a half minutes where main's takes two and a half
 * seconds, and the device was lost. The textures hold exactly what the inlined
 * calls returned, so the step's numbers are unchanged.
 */
const GEOM = /* wgsl */ `
fn isRawFull(i: i32, j: i32) -> bool {
  let dx = 1.0 / f32(nOf());
  let x0 = f32(i) * dx - 0.5; let x1 = f32(i + 1) * dx - 0.5;
  let y0 = f32(j) * dx - 0.5; let y1 = f32(j + 1) * dx - 0.5;
  let fx = max(abs(x0), abs(x1));
  let fy = max(abs(y0), abs(y1));
  return fx * fx + fy * fy <= DISH_R * DISH_R;
}
fn isRawEmpty(i: i32, j: i32) -> bool {
  let n = nOf();
  if (i < 0 || j < 0 || i >= n || j >= n) { return true; }
  let dx = 1.0 / f32(n);
  let x0 = f32(i) * dx - 0.5; let x1 = f32(i + 1) * dx - 0.5;
  let y0 = f32(j) * dx - 0.5; let y1 = f32(j + 1) * dx - 0.5;
  let nx = select(select(0.0, -x1, x1 < 0.0), x0, x0 > 0.0);
  let ny = select(select(0.0, -y1, y1 < 0.0), y0, y0 > 0.0);
  return nx * nx + ny * ny >= DISH_R * DISH_R;
}
fn hostOf(i: i32, j: i32) -> vec2i {
  if (isRawEmpty(i, j)) { return vec2i(-1, -1); }
  if (inDish(i, j)) { return vec2i(i, j); }
  let dx = 1.0 / f32(nOf());
  let x0 = f32(i) * dx - 0.5; let x1 = f32(i + 1) * dx - 0.5;
  let y0 = f32(j) * dx - 0.5; let y1 = f32(j + 1) * dx - 0.5;
  var best = vec2i(-1, -1);
  var bestF = 0.0;
  let fW = faceFrac(x0, y0, y1);
  let fE = faceFrac(x1, y0, y1);
  let fS = faceFrac(y0, x0, x1);
  let fN = faceFrac(y1, x0, x1);
  if (fW > bestF && inDish(i - 1, j)) { bestF = fW; best = vec2i(i - 1, j); }
  if (fE > bestF && inDish(i + 1, j)) { bestF = fE; best = vec2i(i + 1, j); }
  if (fS > bestF && inDish(i, j - 1)) { bestF = fS; best = vec2i(i, j - 1); }
  if (fN > bestF && inDish(i, j + 1)) { bestF = fN; best = vec2i(i, j + 1); }
  return best;
}
fn ownsKid(hi: i32, hj: i32, ki: i32, kj: i32) -> bool {
  if (isRawEmpty(ki, kj) || inDish(ki, kj)) { return false; }
  let h = hostOf(ki, kj);
  return h.x == hi && h.y == hj;
}
fn isCutCell(i: i32, j: i32) -> bool {
  if (!inDish(i, j)) { return false; }
  if (!isRawFull(i, j)) { return true; }
  return ownsKid(i, j, i - 1, j) || ownsKid(i, j, i + 1, j) || ownsKid(i, j, i, j - 1) || ownsKid(i, j, i, j + 1);
}
fn boxMomentsQ1(p0: f32, p1: f32, q0: f32, q1: f32) -> vec3f {
  let swap = (p0 + p1) > (q0 + q1);
  let a0 = select(p0, q0, swap);
  let a1 = select(p1, q1, swap);
  let b0 = select(q0, p0, swap);
  let b1 = select(q1, p1, swap);
  let R2 = DISH_R * DISH_R;
  let xLow = select(0.0, sqrt(max(0.0, R2 - b0 * b0)), b0 < DISH_R);
  let hi = min(a1, xLow);
  if (hi <= a0) { return vec3f(0.0); }
  let xHigh = select(0.0, sqrt(max(0.0, R2 - b1 * b1)), b1 < DISH_R);
  var A = 0.0;
  var Mx = 0.0;
  var My = 0.0;
  let r1b = min(hi, xHigh);
  if (r1b > a0) {
    let a = (b1 - b0) * (r1b - a0);
    A += a;
    Mx += a * 0.5 * (a0 + r1b);
    My += a * 0.5 * (b0 + b1);
  }
  let r2a = max(a0, xHigh);
  if (hi > r2a) {
    var glP = array<f32, 4>(-0.8611363116, -0.3399810436, 0.3399810436, 0.8611363116);
    var glW = array<f32, 4>(0.3478548451, 0.6521451549, 0.6521451549, 0.3478548451);
    let mid = 0.5 * (r2a + hi);
    let half = 0.5 * (hi - r2a);
    for (var k = 0; k < 4; k++) {
      let x = mid + half * glP[k];
      let w = half * glW[k];
      let y = sqrt(max(0.0, R2 - x * x));
      let da = w * max(0.0, y - b0);
      A += da;
      Mx += da * x;
      My += da * 0.5 * (y + b0);
    }
  }
  return select(vec3f(A, Mx, My), vec3f(A, My, Mx), swap);
}
fn boxCircleMoments(i: i32, j: i32) -> vec3f {
  let dx = 1.0 / f32(nOf());
  let x0 = f32(i) * dx - 0.5; let x1 = f32(i + 1) * dx - 0.5;
  let y0 = f32(j) * dx - 0.5; let y1 = f32(j + 1) * dx - 0.5;
  if (isRawFull(i, j)) {
    let a = dx * dx;
    return vec3f(a, a * (x0 + 0.5 * dx), a * (y0 + 0.5 * dx));
  }
  if (isRawEmpty(i, j)) { return vec3f(0.0); }
  let sx = select(1.0, -1.0, x1 <= 0.0);
  let sy = select(1.0, -1.0, y1 <= 0.0);
  let p0 = min(abs(x0), abs(x1));
  let p1 = max(abs(x0), abs(x1));
  let q0 = min(abs(y0), abs(y1));
  let q1 = max(abs(y0), abs(y1));
  let m = boxMomentsQ1(p0, p1, q0, q1);
  return vec3f(m.x, sx * m.y, sy * m.z);
}
// Returns (alpha, cx, cy) for a host cell (i, j) (exact merged polygon for cut cells).
fn cellGeom(i: i32, j: i32) -> vec3f {
  let dx = 1.0 / f32(nOf());
  if (!isCutCell(i, j)) {
    return vec3f(1.0, (f32(i) + 0.5) * dx - 0.5, (f32(j) + 0.5) * dx - 0.5);
  }
  let dx2 = dx * dx;
  var m = boxCircleMoments(i, j);
  if (ownsKid(i, j, i - 1, j)) { m += boxCircleMoments(i - 1, j); }
  if (ownsKid(i, j, i + 1, j)) { m += boxCircleMoments(i + 1, j); }
  if (ownsKid(i, j, i, j - 1)) { m += boxCircleMoments(i, j - 1); }
  if (ownsKid(i, j, i, j + 1)) { m += boxCircleMoments(i, j + 1); }
  let a = m.x / dx2;
  return vec3f(a, m.y / m.x, m.z / m.x);
}
`;

/** Once per dish: GEO = (alpha, cx, cy, cut ? 1 : 0), zero outside the dish; HOST = (host i, host j) as floats, −1 for none. */
const GEO = /* wgsl */ `${HEAD}${GEOM}
@group(0) @binding(1) var Go: texture_storage_2d<rgba32float, write>;
@group(0) @binding(2) var Ho: texture_storage_2d<rgba32float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = nOf();
  let i = i32(id.x);
  let j = i32(id.y);
  if (i >= n || j >= n) { return; }
  let h = hostOf(i, j);
  textureStore(Ho, vec2i(i, j), vec4f(f32(h.x), f32(h.y), 0.0, 0.0));
  if (!inDish(i, j)) {
    textureStore(Go, vec2i(i, j), vec4f(0.0));
    return;
  }
  textureStore(Go, vec2i(i, j), vec4f(cellGeom(i, j), select(0.0, 1.0, isCutCell(i, j))));
}`;

/** The cells' reads, the reconstruction and the HLL flux: shared by the step. */
const SCHEME = /* wgsl */ `
@group(0) @binding(1) var Wc: texture_2d<f32>;
@group(0) @binding(2) var Oc: texture_2d<f32>;
@group(0) @binding(3) var Wb: texture_2d<f32>;
@group(0) @binding(4) var Ob: texture_2d<f32>;
@group(0) @binding(5) var Wo: texture_storage_2d<rgba32float, write>;
@group(0) @binding(6) var Oo: texture_storage_2d<rgba32float, write>;
@group(0) @binding(7) var Gt: texture_2d<f32>;
@group(0) @binding(8) var Ht: texture_2d<f32>;

// The rim's geometry as sloshGeom left it (GEOM above): a host cell's (alpha, cx, cy, cut).
fn cellGeom(i: i32, j: i32) -> vec3f { return textureLoad(Gt, vec2i(i, j), 0).xyz; }
fn isCutCell(i: i32, j: i32) -> bool {
  let n = nOf();
  if (i < 0 || j < 0 || i >= n || j >= n) { return false; }
  return textureLoad(Gt, vec2i(i, j), 0).w > 0.5;
}
fn hostOf(i: i32, j: i32) -> vec2i {
  let n = nOf();
  if (i < 0 || j < 0 || i >= n || j >= n) { return vec2i(-1, -1); }
  return vec2i(textureLoad(Ht, vec2i(i, j), 0).xy);
}
// A sliver outside the disc that (hi, hj) hosts. A raw-empty cell's host is −1, so it is never owned.
fn ownsKid(hi: i32, hj: i32, ki: i32, kj: i32) -> bool {
  if (inDish(ki, kj)) { return false; }
  let h = hostOf(ki, kj);
  return h.x == hi && h.y == hj;
}

// A cell's reconstruction inputs: depth, head (h + z), u, v. Zero outside the dish.
fn base(i: i32, j: i32) -> vec4f {
  if (!inDish(i, j)) { return vec4f(0.0); }
  let w = textureLoad(Wc, vec2i(i, j), 0);
  let h1 = textureLoad(Oc, vec2i(i, j), 0).z;
  let g = cellGeom(i, j);
  let x = g.y;
  let y = g.z;
  let p = pressAt(x + 0.5, y + 0.5);
  let z = -(S.a.y * x + S.a.z * y) / S.b.x - 0.5 * S.s.x * S.s.x * (x * x + y * y) / S.b.x + S.b.y * h1 + p;
  let h = depth(w);
  var u = 0.0;
  var v = 0.0;
  if (h > DRY) { u = w.y / h; v = w.z / h; }
  return vec4f(h, h + z, u, v);
}
// The MC limiter (lib/slosh.ts limit).
fn limit(a: vec4f, b: vec4f) -> vec4f {
  let m = min(min(2.0 * abs(a), 2.0 * abs(b)), 0.5 * abs(a + b));
  return select(vec4f(0.0), sign(a) * m, a * b > vec4f(0.0));
}
// The slope along x (dir 0) or y (dir 1) at a cell: limited, and none on or beside a cut cell.
fn slope(i: i32, j: i32, dir: i32) -> vec4f {
  let o = select(vec2i(0, 1), vec2i(1, 0), dir == 0);
  let b = vec2i(i, j) - o;
  let f = vec2i(i, j) + o;
  if (!inDish(i, j) || isCutCell(i, j) || !inDish(b.x, b.y) || isCutCell(b.x, b.y) || !inDish(f.x, f.y) || isCutCell(f.x, f.y)) { return vec4f(0.0); }
  let c = base(i, j);
  return limit(c - base(b.x, b.y), base(f.x, f.y) - c);
}

// The face's fluxes as the cell on one side sees them: mass, normal momentum (with the hydrostatic correction for that side), tangential momentum.
struct Face { mass: f32, momL: f32, momR: f32, tang: f32, speed: f32 };

// HLL with the hydrostatic reconstruction, between left (hL, eL, uL, vL) and right; u normal.
fn face(L: vec4f, R: vec4f, g: f32) -> Face {
  let hL = L.x; let eL = L.y; let uL = L.z; let vL = L.w;
  let hR = R.x; let eR = R.y; let uR = R.z; let vR = R.w;
  let zs = max(eL - hL, eR - hR);
  let a = max(0.0, eL - zs);
  let b = max(0.0, eR - zs);
  var f0 = 0.0;
  var f1 = 0.0;
  var out: Face;
  if (a > 0.0 || b > 0.0) {
    let cL = sqrt(g * a);
    let cR = sqrt(g * b);
    var sL = min(uL - cL, uR - cR);
    var sR = max(uL + cL, uR + cR);
    if (a <= 0.0) { sL = uR - 2.0 * cR; sR = uR + cR; }
    if (b <= 0.0) { sL = uL - cL; sR = uL + 2.0 * cL; }
    let fL0 = a * uL; let fL1 = a * uL * uL + 0.5 * g * a * a;
    let fR0 = b * uR; let fR1 = b * uR * uR + 0.5 * g * b * b;
    if (sL >= 0.0) { f0 = fL0; f1 = fL1; }
    else if (sR <= 0.0) { f0 = fR0; f1 = fR1; }
    else {
      let k = 1.0 / (sR - sL);
      f0 = (sR * fL0 - sL * fR0 + sL * sR * (b - a)) * k;
      f1 = (sR * fL1 - sL * fR1 + sL * sR * (b * uR - a * uL)) * k;
    }
    out.speed = max(abs(uL) + cL, abs(uR) + cR);
  }
  out.mass = f0;
  // Hydrostatic pressure ½ g h² subtracted so constant pressure cancels identically at rest (PLAN 22o).
  out.momL = f1 - 0.5 * g * a * a;
  out.momR = f1 - 0.5 * g * b * b;
  out.tang = select(f0 * vR, f0 * vL, f0 >= 0.0);
  return out;
}

// The face between cell (i, j) and the next along dir, from the two cells' reconstructions, the rim a mirror.
fn faceAt(i: i32, j: i32, dir: i32, g: f32) -> Face {
  let o = select(vec2i(0, 1), vec2i(1, 0), dir == 0);
  let q = vec2i(i, j) + o;
  let wL = inDish(i, j);
  let wR = inDish(q.x, q.y);
  // The reconstruction is (h, head, normal, tangential): swap u and v for a y face.
  var L = vec4f(0.0);
  var R = vec4f(0.0);
  if (wL) { let c = base(i, j) + 0.5 * slope(i, j, dir); L = select(c.xywz, c, dir == 0); }
  if (wR) { let c = base(q.x, q.y) - 0.5 * slope(q.x, q.y, dir); R = select(c.xywz, c, dir == 0); }
  if (!wR) { R = vec4f(L.x, L.y, -L.z, L.w); }
  if (!wL) { L = vec4f(R.x, R.y, -R.z, R.w); }
  return face(L, R, g);
}

// The steady two-layer laminar drag (lib/slosh.ts twoLayerDrag): [M11, M12, M21, M22].
fn twoLayerDrag(h1: f32, h: f32, mu1: f32, mu2: f32) -> vec4f {
  let a = max(h1, THIN);
  let b = max(h, THIN);
  let det = b * mu1 + a * mu2;
  var R1 = -(a * a) / (2.0 * mu1);
  var R2 = a;
  var A2 = (R1 * mu1 + a * R2) / det;
  var A1 = (b * R2 - mu2 * R1) / det;
  let K11 = -(a * a) / (6.0 * mu1) + A1 * a / 2.0;
  let K21 = A2 * b / 2.0;
  R1 = (b * b) / (2.0 * mu2);
  R2 = b;
  A2 = (R1 * mu1 + a * R2) / det;
  A1 = (b * R2 - mu2 * R1) / det;
  let K12 = A1 * a / 2.0;
  let K22 = -(b * b) / (6.0 * mu2) + A2 * b / 2.0;
  let kd = K11 * K22 - K12 * K21;
  return vec4f(a * K22 / kd, -a * K12 / kd, -b * K21 / kd, b * K11 / kd);
}
`;

/**
 * One of Heun's two stages for a cell (S.a.w is which): the faces, the cell's
 * source, the raft; at the second stage the average with U⁰ and the drag.
 */
const STEP = /* wgsl */ `${HEAD}${SCHEME}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = nOf();
  let i = i32(id.x);
  let j = i32(id.y);
  if (i >= n || j >= n) { return; }
  if (!inDish(i, j)) {
    textureStore(Wo, vec2i(i, j), vec4f(0.0));
    textureStore(Oo, vec2i(i, j), vec4f(0.0));
    return;
  }
  let g = S.b.x;
  let dx = 1.0 / f32(n);
  let dt = S.a.x;
  let w = textureLoad(Wc, vec2i(i, j), 0);
  let o = textureLoad(Oc, vec2i(i, j), 0);
  // The water: interior fast path, or merged cut-cell rim (PLAN 22o).
  let hc = depth(w);
  var dh = 0.0;
  var dqx = 0.0;
  var dqy = 0.0;
  if (!isCutCell(i, j)) {
    let fe = faceAt(i, j, 0, g);
    let fw = faceAt(i - 1, j, 0, g);
    let fN = faceAt(i, j, 1, g);
    let fs = faceAt(i, j - 1, 1, g);
    let sx = slope(i, j, 0);
    let sy = slope(i, j, 1);
    dh = -(fe.mass - fw.mass + fN.mass - fs.mass) / dx;
    dqx = -(fe.momL - fw.momR) / dx - (fN.tang - fs.tang) / dx - g * hc * sx.y / dx;
    dqy = -(fN.momL - fs.momR) / dx - (fe.tang - fw.tang) / dx - g * hc * sy.y / dx;
  } else {
    let geom = cellGeom(i, j);
    let alpha = geom.x;
    let bc = base(i, j);
    var lnx = 0.0;
    var lny = 0.0;
    var offs = array<vec2i, 5>(vec2i(0, 0), vec2i(-1, 0), vec2i(1, 0), vec2i(0, -1), vec2i(0, 1));
    for (var m = 0; m < 5; m++) {
      let si = i + offs[m].x;
      let sj = j + offs[m].y;
      if (m > 0 && !ownsKid(i, j, si, sj)) { continue; }
      let x0 = f32(si) * dx - 0.5; let x1 = f32(si + 1) * dx - 0.5;
      let y0 = f32(sj) * dx - 0.5; let y1 = f32(sj + 1) * dx - 0.5;
      let fE = faceFrac(x1, y0, y1);
      if (fE > 0.0) {
        let q = hostOf(si + 1, sj);
        if (q.x >= 0 && (q.x != i || q.y != j)) {
          let fc = face(bc, base(q.x, q.y), g);
          dh -= fE * fc.mass; dqx -= fE * fc.momL; dqy -= fE * fc.tang; lnx -= fE;
        }
      }
      let fW = faceFrac(x0, y0, y1);
      if (fW > 0.0) {
        let q = hostOf(si - 1, sj);
        if (q.x >= 0 && (q.x != i || q.y != j)) {
          let fc = face(base(q.x, q.y), bc, g);
          dh += fW * fc.mass; dqx += fW * fc.momR; dqy += fW * fc.tang; lnx += fW;
        }
      }
      let fN = faceFrac(y1, x0, x1);
      if (fN > 0.0) {
        let q = hostOf(si, sj + 1);
        if (q.x >= 0 && (q.x != i || q.y != j)) {
          let fc = face(bc.xywz, base(q.x, q.y).xywz, g);
          dh -= fN * fc.mass; dqy -= fN * fc.momL; dqx -= fN * fc.tang; lny -= fN;
        }
      }
      let fS = faceFrac(y0, x0, x1);
      if (fS > 0.0) {
        let q = hostOf(si, sj - 1);
        if (q.x >= 0 && (q.x != i || q.y != j)) {
          let fc = face(base(q.x, q.y).xywz, bc.xywz, g);
          dh += fS * fc.mass; dqy += fS * fc.momR; dqx += fS * fc.tang; lny += fS;
        }
      }
    }
    let lw = length(vec2f(lnx, lny));
    if (lw > 0.0 && hc > DRY) {
      let un = (w.y * lnx + w.z * lny) / (hc * lw);
      let f1ex = hc * un * (un + abs(un) + sqrt(g * hc));
      dqx -= lnx * f1ex;
      dqy -= lny * f1ex;
    }
    let invA = 1.0 / (alpha * dx);
    dh *= invA; dqx *= invA; dqy *= invA;
  }
  // The raft: down the head's slope (central where both sides are in the dish), its momentum upwind.
  var dox = 0.0;
  var doy = 0.0;
  if (o.z > 0.0) {
    let wl = inDish(i - 1, j);
    let wr = inDish(i + 1, j);
    let wd = inDish(i, j - 1);
    let wu = inDish(i, j + 1);
    let ec = base(i, j).y;
    var gx = 0.0;
    var gy = 0.0;
    if (wl && wr) { gx = (base(i + 1, j).y - base(i - 1, j).y) / (2.0 * dx); }
    else if (wr) { gx = (base(i + 1, j).y - ec) / dx; }
    else if (wl) { gx = (ec - base(i - 1, j).y) / dx; }
    if (wd && wu) { gy = (base(i, j + 1).y - base(i, j - 1).y) / (2.0 * dx); }
    else if (wu) { gy = (base(i, j + 1).y - ec) / dx; }
    else if (wd) { gy = (ec - base(i, j - 1).y) / dx; }
    let ol = textureLoad(Oc, vec2i(max(i - 1, 0), j), 0).xy;
    let oR = textureLoad(Oc, vec2i(min(i + 1, n - 1), j), 0).xy;
    let od = textureLoad(Oc, vec2i(i, max(j - 1, 0)), 0).xy;
    let ou = textureLoad(Oc, vec2i(i, min(j + 1, n - 1)), 0).xy;
    var adv = vec2f(0.0);
    if (o.x > 0.0) { if (wl) { adv += o.x * (o.xy - ol); } } else { if (wr) { adv += o.x * (oR - o.xy); } }
    if (o.y > 0.0) { if (wd) { adv += o.y * (o.xy - od); } } else { if (wu) { adv += o.y * (ou - o.xy); } }
    dox = -g * gx - adv.x / dx;
    doy = -g * gy - adv.y / dx;
  }
  // The turning frame's Euler and Coriolis forces (lib/slosh.ts frameForces): zero unless the dish spins.
  if (S.s.x != 0.0 || S.s.y != 0.0) {
    let cg = cellGeom(i, j);
    let xc = cg.y;
    let yc = cg.z;
    dqx += hc * S.s.y * yc + 2.0 * S.s.x * w.z;
    dqy += -hc * S.s.y * xc - 2.0 * S.s.x * w.y;
    if (o.z > 0.0) {
      dox += S.s.y * yc + 2.0 * S.s.x * o.y;
      doy += -S.s.y * xc - 2.0 * S.s.x * o.x;
    }
  }
  var W = vec4f(w.x + dt * dh, w.y + dt * dqx, w.z + dt * dqy, 0.0);
  var O = vec4f(o.x + dt * dox, o.y + dt * doy, o.z, 0.0);
  if (S.a.w > 1.5) {
    let wb = textureLoad(Wb, vec2i(i, j), 0);
    let ob = textureLoad(Ob, vec2i(i, j), 0);
    W = vec4f(0.5 * wb.xyz + 0.5 * W.xyz, 0.0);
    O = vec4f(0.5 * ob.xy + 0.5 * O.xy, o.z, 0.0);
  }
  if (S.c.y + W.x < 0.0) { W.x = -S.c.y; }
  let h = depth(W);
  if (h <= DRY) { W.y = 0.0; W.z = 0.0; }
  if (S.a.w > 1.5 && h > DRY) {
    // The drag, implicit: (mass + dt M) U = mass U*, a 2×2 solve on each axis.
    let r = S.b.y;
    let M = twoLayerDrag(o.z, h, S.b.w, max(1e-12, S.b.z));
    let m1 = r * o.z;
    let m2 = h;
    let a = m1 + dt * M.x;
    let b = dt * M.y;
    let c = dt * M.z;
    let d = m2 + dt * M.w;
    let det = a * d - b * c;
    let u2 = W.yz / h;
    let u1 = select(vec2f(0.0), O.xy, o.z > 0.0);
    let r1 = m1 * u1;
    let r2 = m2 * u2;
    let n1 = (d * r1 - b * r2) / det;
    let n2 = (a * r2 - c * r1) / det;
    W = vec4f(W.x, n2 * h, 0.0);
    O = vec4f(n1, o.z, 0.0);
  }
  textureStore(Wo, vec2i(i, j), W);
  textureStore(Oo, vec2i(i, j), O);
}`;

/**
 * The oil's thickness, read from the plate: the mix's oil share (its red)
 * averaged over the cell's footprint, sixteen reads of the plate's grid
 * (`S.c.w` is its size; 0 for none), times the lens. The velocities are kept,
 * and the water is copied alongside so the step starts from one copy of both.
 */
const OIL = /* wgsl */ `${HEAD}
@group(0) @binding(1) var Wc: texture_2d<f32>;
@group(0) @binding(2) var Oc: texture_2d<f32>;
@group(0) @binding(3) var mixT: texture_2d<f32>;
@group(0) @binding(4) var Wo: texture_storage_2d<rgba32float, write>;
@group(0) @binding(5) var Oo: texture_storage_2d<rgba32float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = nOf();
  let i = i32(id.x);
  let j = i32(id.y);
  if (i >= n || j >= n) { return; }
  let o = textureLoad(Oc, vec2i(i, j), 0);
  let N = i32(S.c.w);
  var s = 0.0;
  if (N > 0 && inDish(i, j)) {
    let k = f32(N) / f32(n);
    for (var b = 0; b < 4; b++) {
      for (var a = 0; a < 4; a++) {
        let px = clamp(i32(floor((f32(i) + (f32(a) + 0.5) / 4.0) * k)), 0, N - 1);
        let py = clamp(i32(floor((f32(j) + (f32(b) + 0.5) / 4.0) * k)), 0, N - 1);
        s += clamp(textureLoad(mixT, vec2i(px, py), 0).r, 0.0, 1.0);
      }
    }
    s = s / 16.0;
  }
  let h1 = select(0.0, S.c.z * s, s > THIN);
  textureStore(Wo, vec2i(i, j), textureLoad(Wc, vec2i(i, j), 0));
  textureStore(Oo, vec2i(i, j), vec4f(o.xy, h1, 0.0));
}`;

/** Level and still with the oil floating on it (lib/slosh.ts rest): the water under a lens shallower by r h₁ (stored as that departure from rest). */
const REST = /* wgsl */ `${HEAD}
@group(0) @binding(1) var Oc: texture_2d<f32>;
@group(0) @binding(2) var Wo: texture_storage_2d<rgba32float, write>;
@group(0) @binding(3) var Oo: texture_storage_2d<rgba32float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = nOf();
  let i = i32(id.x);
  let j = i32(id.y);
  if (i >= n || j >= n) { return; }
  let h1 = select(0.0, textureLoad(Oc, vec2i(i, j), 0).z, inDish(i, j));
  let d = select(0.0, -S.b.y * h1, inDish(i, j));
  textureStore(Wo, vec2i(i, j), vec4f(d, 0.0, 0.0, 0.0));
  textureStore(Oo, vec2i(i, j), vec4f(0.0, 0.0, h1, 0.0));
}`;

/**
 * What the plate is handed: F the two layers' velocities (water xy, oil zw;
 * the oil's is the water's where there is none), D the depth of both layers
 * over the rest depth (red) and the oil's share (green). Zero outside the dish.
 */
const OUT = /* wgsl */ `${HEAD}
@group(0) @binding(1) var Wc: texture_2d<f32>;
@group(0) @binding(2) var Oc: texture_2d<f32>;
@group(0) @binding(3) var F: texture_storage_2d<rgba32float, write>;
@group(0) @binding(4) var D: texture_storage_2d<rgba32float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = nOf();
  let i = i32(id.x);
  let j = i32(id.y);
  if (i >= n || j >= n) { return; }
  if (!inDish(i, j)) {
    textureStore(F, vec2i(i, j), vec4f(0.0));
    textureStore(D, vec2i(i, j), vec4f(0.0));
    return;
  }
  let w = textureLoad(Wc, vec2i(i, j), 0);
  let o = textureLoad(Oc, vec2i(i, j), 0);
  let h = depth(w);
  let u2 = select(vec2f(0.0), w.yz / h, h > DRY);
  let u1 = select(u2, o.xy, o.z > 0.0);
  textureStore(F, vec2i(i, j), vec4f(u2, u1));
  textureStore(D, vec2i(i, j), vec4f((h + o.z) / S.c.y, o.z / S.c.z, 0.0, 0.0));
}`;

export const SLOSH_KERNELS = { sloshGeom: GEO, sloshStep: STEP, sloshOil: OIL, sloshRest: REST, sloshOut: OUT } as const;
export type SloshKernel = keyof typeof SLOSH_KERNELS;
