/**
 * Walking drops' kernels (PLAN 34a-22-pilotwave): the drops' own step, and
 * the dent each landing leaves in the shaken dish's wave. The physics, and
 * where each number is from, is in src/lib/walkers.ts; how they sit inside a
 * substep of the Faraday solver, in src/gpu/walkers.ts.
 *
 * The dents are laid in Fourier space, each drop at its exact place, with the
 * exact strength of every wave (k tanh kh / w). On the grid it would be a few
 * cells' splash, and a drop would feel the grid in its own wave: it would
 * walk along the rows. The sum costs 48 sines for each of 15,000 waves a
 * substep, which a graphics processor does in well under a tenth of a
 * millisecond.
 *
 * A dent is laid at the place halfway along the drop's step, not at its end.
 * The landings are spread over the whole substep while the drop moves, and
 * the wave's own step (an exponential one) takes them as spread. Laid at the
 * end, every dent sat a little too far forward, and the slope behind a drop
 * was too steep: at 120 steps a second a drop left nearly still grew faster
 * than one stepped 960 times a second did, 10.2 mm/s against 6.4 after a
 * second, and began to walk at a shaking too weak to walk on. Halfway, 6.5.
 *
 * The drop presses over its own width, a Gaussian of its radius (never under
 * 0.9 of a cell, below which the grid cannot hold one), and it feels the
 * slope over the same width. One width for both, so that two drops push each
 * other equally.
 */
import { FARADAY_N, FARADAY_PARAMS_WGSL } from './faraday';
import { WALKERS } from '../../lib/walkers';

/*
  drop:  how many, their radius (m), the width they press over (m), the skid (1/s)
  phase: sin and cos of the landing's phase, a drop's volume (m³), the rim's radius (m)
  air:   the air's drag (1/s), the air film's spring between two drops (1/s²), unused
  The drops: [0] radius, how many, the dish's width (m), 1; then (x, y, vx, vy) each, metres from the field's corner.
*/
const WP = /* wgsl */ `
struct WP { drop: vec4f, phase: vec4f, air: vec4f };
@group(0) @binding(1) var<uniform> W: WP;
`;

export const WALKER_KERNELS = {
  /* One step of every drop: pushed by the slope under it, slowed by its landings and the air, carried by the liquid. */
  walkerStep: /* wgsl */ `${FARADAY_PARAMS_WGSL}${WP}
@group(0) @binding(2) var<storage, read_write> drops: array<vec4f>;
@group(0) @binding(3) var<storage, read> uv: array<vec2f>;
@group(0) @binding(4) var<storage, read> zu: array<vec2f>;
@group(0) @binding(5) var vel: texture_2d<f32>;
var<workgroup> was: array<vec2f, ${WALKERS}>;
fn plateFlow(at: vec2f) -> vec2f {
  let size = vec2f(textureDimensions(vel));
  if (size.x < 2.0 || F.flow.x == 0.0) { return vec2f(0.0); }
  let p = clamp(at * size - 0.5, vec2f(0.0), size - 1.0);
  let i = vec2i(floor(p));
  let f = p - floor(p);
  let hi = min(i + 1, vec2i(size) - 1);
  let a = textureLoad(vel, i, 0).xy;
  let b = textureLoad(vel, vec2i(hi.x, i.y), 0).xy;
  let c = textureLoad(vel, vec2i(i.x, hi.y), 0).xy;
  let d = textureLoad(vel, hi, 0).xy;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y) * F.flow.x;
}
@compute @workgroup_size(${WALKERS})
fn main(@builtin(local_invocation_index) t: u32) {
  was[t] = drops[t + 1u].xy;
  workgroupBarrier();
  if (f32(t) >= W.drop.x) { return; }
  let n = i32(nOf());
  let side = F.grid.y;
  let dx = side / f32(n);
  let dt = F.grid.z;
  let p = was[t];
  var v = drops[t + 1u].zw;
  // The slope the landing meets, over the drop's own width: the gradient of the two amplitudes under a Gaussian.
  let s2 = W.drop.z * W.drop.z;
  // Five widths out. At four the window, whole cells round a drop between two, was lopsided by a two-thousandth, and a deep dent's
  // own depth then read as a slope: a drop nudged at 27 degrees to the grid went off at 24 (npm run walkers, "the way it was nudged").
  let reach = min(i32(ceil(5.0 * W.drop.z / dx)), 18);
  let c = vec2i(floor(p / dx));
  var gx = vec2f(0.0);
  var gy = vec2f(0.0);
  var sum = 0.0;
  for (var j = -reach; j <= reach; j++) {
    for (var i = -reach; i <= reach; i++) {
      let d = (vec2f(c + vec2i(i, j)) + 0.5) * dx - p;
      let w = exp(-0.5 * dot(d, d) / s2);
      let z = uv[wrap(c.x + i, c.y + j, n)];
      sum += w;
      gx += w * d.x * z;
      gy += w * d.y * z;
    }
  }
  let land = vec2f(W.phase.y, -W.phase.x);
  let slope = vec2f(dot(gx, land), dot(gy, land)) / (sum * s2);
  var push = -F.layer.x * slope;
  // Two drops that would touch are held apart by the film of air between them. Each is a drop of
  // oil, so what it pushes back with is its own surface, a spring of sigma a metre on its mass; taken at the step's end, so that
  // a step longer than that spring's swing still holds.
  for (var k = 0u; k < u32(W.drop.x); k++) {
    let d = p - was[k];
    let far = length(d);
    if (k != t && far < 2.2 * W.drop.y && far > 1e-9) { push += d * ((2.2 * W.drop.y / far - 1.0) * W.air.y / (1.0 + 2.0 * W.air.y * dt * dt)); }
  }
  var liquid = plateFlow(p / side);
  if (F.more.w < 0.5) { let q = vec2i(floor(p / dx)); liquid += zu[wrap(q.x, q.y, n)]; }
  let drag = W.drop.w + W.air.x;
  let keep = exp(-drag * dt);
  v = v * keep + (push + W.drop.w * liquid) * ((1.0 - keep) / drag);
  if (!(dot(v, v) < 1.0)) { v = vec2f(0.0); }
  var to = p + v * dt;
  // The rim: the wave cannot stand in the shallows there, and a walker turns back.
  let out = to - 0.5 * side;
  let r = length(out);
  if (r > W.phase.w) {
    let e = out / r;
    to = 0.5 * side + e * W.phase.w;
    v -= e * (2.0 * max(dot(v, e), 0.0));
  }
  drops[t + 1u] = vec4f(to, v);
}`,

  /* Every landing's dent, in every wave, before the wave's own step (wgsl/faraday.ts, faradayAdvance). One of each pair k, -k does both. */
  walkerDent: /* wgsl */ `${FARADAY_PARAMS_WGSL}${WP}
@group(0) @binding(2) var<storage, read> drops: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> z: array<vec2f>;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = nOf();
  if (id.x >= n * n) { return; }
  let fx = id.x % n;
  let fy = id.x / n;
  let j = ((n - fx) % n) + ((n - fy) % n) * n;
  if (j <= id.x) { return; }
  let s = vec2i(select(i32(fx), i32(fx) - i32(n), fx >= n / 2u), select(i32(fy), i32(fy) - i32(n), fy >= n / 2u));
  let cut = i32(n) / 3;
  if (abs(s.x) > cut || abs(s.y) > cut) { return; }
  let kv = vec2f(s) * (6.28318531 / F.grid.y);
  let k = length(kv);
  let wide = exp(-0.5 * k * k * W.drop.z * W.drop.z);
  if (wide < 1e-5) { return; }
  let dx = F.grid.y / f32(n);
  var h = vec2f(0.0);
  for (var i = 0u; i < u32(W.drop.x); i++) {
    let d = drops[i + 1u];
    let a = dot(kv, d.xy - 0.5 * F.grid.z * d.zw - 0.5 * dx);
    h += vec2f(cos(a), -sin(a));
  }
  let th = tanh(k * F.drive.z);
  let w = sqrt((F.layer.x * k + F.layer.y * k * k * k) * th);
  h *= W.phase.z * F.layer.x * k * th / w * wide / (dx * dx);
  let q = W.phase.xy;
  z[id.x] += vec2f(q.x * h.x - q.y * h.y, q.x * h.y + q.y * h.x);
  z[j] += vec2f(q.x * h.x + q.y * h.y, q.y * h.x - q.x * h.y);
}`,
} as const;

/** The dent's dispatch: one workgroup for each 64 of the spectrum's places. */
export const WALKER_DENT_GROUPS = Math.ceil((FARADAY_N * FARADAY_N) / 64);
