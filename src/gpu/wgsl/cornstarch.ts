/**
 * The cornstarch's kernels (PLAN 34a-22d). What it is and why it opens holes
 * is in lib/cornstarch.ts; the buffers and the order are gpu/cornstarchPlate.ts.
 *
 * One height, h metres, a cell, and one sum. Averaged through its depth a
 * thin layer moves by
 *
 *     dh/dt = - div q,   q = < G h^3 m(|G| h) > / 3 eta
 *     G = - rho g (1 + Gamma cos t) grad h + sigma grad curvature
 *
 * G is the push on each cubic metre (its weight down the surface's slope, and
 * the pull of a curved surface), |G| h the stress it puts on the floor, and m
 * how freely a column of this mix runs at that stress (cornTable). The angle
 * brackets are the average over a shake, at CORN_PHASES moments of it. The
 * shake is ten to a hundred times faster than the layer moves, so the average
 * is what is stepped; the surface's own jump within one shake is not drawn.
 *
 * Every push is worked out on the line between two cells and taken from one
 * and given to the other, so the layer neither gains nor loses liquid, and the
 * depth that carries it is the one it comes from, so a hole runs dry and no
 * further.
 *
 * Surface tension on a 0.8 mm grid would hold an honest step to ten
 * microseconds. So the change a step asks for is found from the height as it
 * stands and then eased, each ripple by what the stiffest cell's own surface
 * tension would do to it over the step (cornSettle, on the water's own FFT).
 * Where the layer has stopped there is no change to ease, so the shapes it
 * comes to rest in are the sum's own; the smallest ones only get there later.
 */
import { CORN_PHASES, CORN_STRESS_LO, CORN_TABLE } from '../../lib/cornstarch';

const HEAD = /* wgsl */ `
struct CP {
  // N, the dish's side in metres, the substep's dt, log2 N: the water's own first four (faradayFft reads them).
  grid: vec4f,
  // The shake in g, its frequency, the mix's Pa s while it runs, the layer's depth at rest.
  drive: vec4f,
  // g, rho, sigma, how much of the stiffest ripple a step answers for.
  layer: vec4f,
  // The film left in a hole, table entries a factor e, metres a second a unit of the plate's velocity, spare.
  more: vec4f,
  // What pushes on it this step: where and how wide, in dishes, and the share of the depth it takes at its middle.
  poke: array<vec4f, 4>,
};
@group(0) @binding(0) var<uniform> C: CP;
fn nOf() -> i32 { return i32(C.grid.x); }
fn wrap(x: i32, y: i32, n: i32) -> u32 { return u32(((y % n) + n) % n) * u32(n) + u32(((x % n) + n) % n); }
`;

export const CORN_KERNELS = {
  /*
    Something pushes down on it: a puff of air on the beat, a hand, a drop
    landing. What is pushed out of the dent stands round it: a share `w` of the
    depth goes at the middle as (1 - s) e^-s, s the distance in radii squared,
    which has no volume of its own. What becomes of the dent is the mix's to
    say. Once a step, and only on a step something pushed.
  */
  cornPoke: /* wgsl */ `${HEAD}
@group(0) @binding(1) var<storage, read_write> h: array<f32>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = nOf();
  let i = wrap(i32(id.x), i32(id.y), n);
  let at = (vec2f(id.xy) + 0.5) / f32(n);
  var now = h[i];
  for (var k = 0; k < 4; k++) {
    let p = C.poke[k];
    if (p.w <= 0.0) { continue; }
    let d = (at - p.xy) / p.z;
    let s = dot(d, d);
    now *= 1.0 - p.w * (1.0 - s) * exp(-min(s, 40.0));
  }
  h[i] = max(now, C.more.x);
}`,

  /*
    The surface's curvature, 1/m, from unit slopes on the lines between cells,
    so a steep wall pulls as a wall and not as a small slope's square. And the
    ledger turned over: what the last substep weighed is what this one sets right.
  */
  cornCurve: /* wgsl */ `${HEAD}
@group(0) @binding(1) var<storage, read> h: array<f32>;
@group(0) @binding(2) var<storage, read_write> bend: array<f32>;
@group(0) @binding(3) var<storage, read_write> ledger: array<atomic<u32>, 4>;
fn at(x: i32, y: i32) -> f32 { return h[wrap(x, y, nOf())]; }
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = nOf();
  let x = i32(id.x);
  let y = i32(id.y);
  if (x == 0 && y == 0) {
    atomicStore(&ledger[2], atomicLoad(&ledger[1]));
    atomicStore(&ledger[1], 0u);
    atomicStore(&ledger[0], 0u);
  }
  let q = f32(n) / C.grid.y;
  let c = at(x, y);
  let e = at(x + 1, y); let w = at(x - 1, y);
  let s = at(x, y + 1); let o = at(x, y - 1);
  let se = at(x + 1, y + 1); let sw = at(x - 1, y + 1);
  let ne = at(x + 1, y - 1); let nw = at(x - 1, y - 1);
  let eN = (e - c) * q; let eT = (s - o + se - ne) * 0.25 * q;
  let wN = (c - w) * q; let wT = (s - o + sw - nw) * 0.25 * q;
  let sN = (s - c) * q; let sT = (e - w + se - sw) * 0.25 * q;
  let oN = (c - o) * q; let oT = (e - w + ne - nw) * 0.25 * q;
  bend[wrap(x, y, n)] = (eN / sqrt(1.0 + eN * eN + eT * eT) - wN / sqrt(1.0 + wN * wN + wT * wT)
    + sN / sqrt(1.0 + sN * sN + sT * sT) - oN / sqrt(1.0 + oN * oN + oT * oT)) * q;
}`,

  /*
    What crosses each cell's right and lower line: the shake's own flow, m^2/s
    (xy), and the speed of the plate's flow there, m/s (zw).
  */
  cornFlux: /* wgsl */ `${HEAD}
@group(0) @binding(1) var<storage, read> h: array<f32>;
@group(0) @binding(2) var<storage, read> bend: array<f32>;
@group(0) @binding(3) var<storage, read> ease: array<f32>;
@group(0) @binding(4) var<storage, read_write> flux: array<vec4f>;
@group(0) @binding(5) var<storage, read_write> ledger: array<atomic<u32>, 4>;
@group(0) @binding(6) var vel: texture_2d<f32>;
var<workgroup> stiff: atomic<u32>;
fn at(x: i32, y: i32) -> f32 { return h[wrap(x, y, nOf())]; }
fn kAt(x: i32, y: i32) -> f32 { return bend[wrap(x, y, nOf())]; }
fn easeAt(stress: f32) -> f32 {
  let p = clamp((log(max(stress, 1e-9)) - ${Math.log(CORN_STRESS_LO).toFixed(6)}) * C.more.y, 0.0, ${(CORN_TABLE - 1.001).toFixed(3)});
  let i = u32(p);
  return mix(ease[i], ease[i + 1u], fract(p));
}
// How much of the shake reaches the floor as a steady push would (lib/cornstarch.ts cornReach).
fn reach(depth: f32) -> f32 {
  let a = clamp(depth * sqrt(3.14159265 * C.drive.y * C.layer.y / C.drive.z), 1e-3, 20.0);
  // For a thin film the two cosh and cos terms cancel to nothing in 32 bits: the limit is 1.
  if (a < 0.05) { return 1.0; }
  let c = cosh(2.0 * a);
  let k = cos(2.0 * a);
  return sqrt((c - k) / (c + k)) / (a * 1.41421356);
}
// Across a line: slope and pull along it (n) and beside it (t), the depths either side. The flow, and how stiff the line is.
fn across(slopeN: f32, slopeT: f32, pullN: f32, pullT: f32, here: f32, there: f32) -> vec2f {
  let depth = max(0.5 * (here + there), C.more.x);
  let g = C.layer.x * C.layer.y;
  let shake = C.drive.x * reach(depth);
  var q = 0.0;
  var soft = 0.0;
  for (var j = 0; j < ${CORN_PHASES}; j++) {
    let w = g * (1.0 + shake * cos(3.14159265 * (f32(j) + 0.5) / ${CORN_PHASES}.0));
    let gn = -w * slopeN + pullN;
    let gt = -w * slopeT + pullT;
    let m = easeAt(length(vec2f(gn, gt)) * depth);
    // The liquid that moves is the side it comes from.
    let source = max(select(there, here, gn > 0.0) - C.more.x, 0.0);
    q += gn * source * depth * depth * m;
    soft += depth * depth * depth * m;
  }
  return vec2f(q / (3.0 * C.drive.z), soft) / ${CORN_PHASES}.0;
}
fn plateFlow(x: f32, y: f32) -> vec2f {
  let size = vec2f(textureDimensions(vel));
  if (size.x < 2.0 || C.more.z == 0.0) { return vec2f(0.0); }
  let p = clamp(vec2i(vec2f(x, y) / C.grid.x * size), vec2i(0), vec2i(size) - 1);
  return textureLoad(vel, p, 0).xy * C.more.z;
}
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) t: u32) {
  let n = nOf();
  if (t == 0u) { atomicStore(&stiff, 0u); }
  workgroupBarrier();
  let x = i32(id.x);
  let y = i32(id.y);
  let q = f32(n) / C.grid.y;
  let s = C.layer.z * q;
  let c = at(x, y); let e = at(x + 1, y); let d = at(x, y + 1); let ed = at(x + 1, y + 1);
  let kc = kAt(x, y); let ke = kAt(x + 1, y); let kd = kAt(x, y + 1); let ked = kAt(x + 1, y + 1);
  let right = across((e - c) * q, (d - at(x, y - 1) + ed - at(x + 1, y - 1)) * 0.25 * q,
    (ke - kc) * s, (kd - kAt(x, y - 1) + ked - kAt(x + 1, y - 1)) * 0.25 * s, c, e);
  let down = across((d - c) * q, (e - at(x - 1, y) + ed - at(x - 1, y + 1)) * 0.25 * q,
    (kd - kc) * s, (ke - kAt(x - 1, y) + ked - kAt(x - 1, y + 1)) * 0.25 * s, c, d);
  let u = vec2f(plateFlow(f32(x) + 1.0, f32(y) + 0.5).x, plateFlow(f32(x) + 0.5, f32(y) + 1.0).y);
  flux[wrap(x, y, n)] = vec4f(right.x, down.x, u);
  atomicMax(&stiff, bitcast<u32>(max(right.y, down.y)));
  workgroupBarrier();
  if (t == 0u) { atomicMax(&ledger[0], atomicLoad(&stiff)); }
}`,

  /*
    What the substep asks each cell to rise by, metres, as the FFT's complex
    line: what the shake's flow brings less what it takes. And, kept apart
    from it, what the plate's flow carries in from upstream, read where the
    liquid here stood when the substep began, so a flick that crosses several
    cells in one is followed too. It is kept apart because the easing below
    answers for the shake's flow alone: with both in one line it held the
    carrying back as well, and a hole went at 0.4 of the speed of the liquid it
    is in ('npm run cornstarch', push). The height is carried and the liquid is
    not, because where the plate's flow spreads or gathers it is its glass
    going down or coming up, and there is no glass on a shaken dish.
  */
  cornAsk: /* wgsl */ `${HEAD}
@group(0) @binding(1) var<storage, read> flux: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> z: array<vec2f>;
@group(0) @binding(3) var<storage, read> h: array<f32>;
@group(0) @binding(4) var<storage, read_write> brought: array<f32>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = nOf();
  let x = i32(id.x);
  let y = i32(id.y);
  let i = wrap(x, y, n);
  let out = flux[i];
  let west = flux[wrap(x - 1, y, n)];
  let north = flux[wrap(x, y - 1, n)];
  let cells = C.grid.z * f32(n) / C.grid.y;
  z[i] = vec2f(-(out.x - west.x + out.y - north.y) * cells, 0.0);
  let back = vec2f(f32(x), f32(y)) - clamp(0.5 * (out.zw + vec2f(west.z, north.w)) * cells, vec2f(-8.0), vec2f(8.0));
  let b = vec2i(floor(back));
  let f = back - floor(back);
  brought[i] = mix(mix(h[wrap(b.x, b.y, n)], h[wrap(b.x + 1, b.y, n)], f.x), mix(h[wrap(b.x, b.y + 1, n)], h[wrap(b.x + 1, b.y + 1, n)], f.x), f.y) - h[i];
}`,

  /* Each ripple of it eased by what the stiffest line's surface tension and weight would do to it over the step. */
  cornSettle: /* wgsl */ `${HEAD}
@group(0) @binding(1) var<storage, read_write> z: array<vec2f>;
@group(0) @binding(2) var<storage, read_write> ledger: array<atomic<u32>, 4>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = nOf();
  let half = n / 2;
  let f = vec2i(id.xy);
  let k = vec2f(select(f, f - vec2i(n), f >= vec2i(half))) * 6.28318531 / C.grid.y;
  let k2 = dot(k, k);
  let stiff = bitcast<f32>(atomicLoad(&ledger[0]));
  // Its weight levels a ripple too, and over a whole step would throw a wide one past level and back: both are answered for.
  let pull = C.layer.z * k2 * k2 + C.layer.x * C.layer.y * k2;
  z[wrap(f.x, f.y, n)] /= 1.0 + C.grid.z * C.layer.w * stiff / (3.0 * C.drive.z) * pull;
}`,

  /*
    The layer as it now stands; what the plate reads of it (its height over
    the level it rests at); and the speed the shake moves it at, m/s, which is
    what carries the colour. A cell eased below its film is put back on it, and
    what the presses and that took or gave is spread over the dish a little at
    a time, off the ledger, so the dish holds what was poured.
  */
  cornRise: /* wgsl */ `${HEAD}
@group(0) @binding(1) var<storage, read_write> h: array<f32>;
@group(0) @binding(2) var<storage, read> z: array<vec2f>;
@group(0) @binding(3) var<storage, read> flux: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> eta: array<f32>;
@group(0) @binding(5) var<storage, read_write> zu: array<vec2f>;
@group(0) @binding(6) var<storage, read_write> ledger: array<atomic<u32>, 4>;
@group(0) @binding(7) var<storage, read> brought: array<f32>;
var<workgroup> held: atomic<u32>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) t: u32) {
  let n = nOf();
  if (t == 0u) { atomicStore(&held, 0u); }
  workgroupBarrier();
  let x = i32(id.x);
  let y = i32(id.y);
  let i = wrap(x, y, n);
  let rest = C.drive.w;
  // Counted in ten-thousandths of the resting depth: 2^32 of them is six and a half dishes.
  let unit = rest * 1e-4;
  let weighed = f32(atomicLoad(&ledger[2])) * unit / f32(n * n);
  let owed = select(0.0, clamp(rest - weighed, -0.02 * rest, 0.02 * rest), weighed > 0.0);
  let was = h[i];
  let now = clamp(was + z[i].x + brought[i] + owed * clamp(was / rest, 0.0, 1.0), C.more.x, rest * 8.0);
  h[i] = now;
  eta[i] = now - rest;
  let f = flux[i].xy;
  let u = 0.5 * (f + vec2f(flux[wrap(x - 1, y, n)].x, flux[wrap(x, y - 1, n)].y)) / max(now, 0.2 * rest);
  zu[i] = u * min(1.0, 0.1 / max(length(u), 1e-9));
  atomicAdd(&held, u32(now / unit + 0.5));
  workgroupBarrier();
  if (t == 0u) { atomicAdd(&ledger[1], atomicLoad(&held)); }
}`,
};

export type CornKernel = keyof typeof CORN_KERNELS;
