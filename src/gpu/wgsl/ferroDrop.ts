/**
 * The ferrofluid's surface in the closeup: a drop that stands up off the
 * glass and catches the light (PLAN §29a).
 *
 * What the owner asked for, 2026-10-11: "I want to see a drop of ferro fluid
 * with light reflecting off of it, with some dye on top of it as it gets
 * pulled through dyes". What the closeup drew was a flat black disc with a
 * brown line round it and one painted dot: the solver carries the
 * ferrofluid as a layer of one depth everywhere (a full cell is 0.3 l_c,
 * FILM_H0), so there was no surface to light, and the dot was a fixed
 * Blinn–Phong lobe placed by the distance to the edge, whatever the drop's
 * shape. Rendered in the lab with Ferro Paint's settings and a drop 0.03 of
 * the plate across, the drop's inside was one value of black to the byte.
 *
 * ## The shape: a sessile drop, and the magnet under it
 *
 * A drop of oil-based ferrofluid under water on clean glass beads up: the
 * glass would rather be wet by the water. Its surface is where the pressure
 * jump of surface tension balances its weight against the water's and the
 * magnet's pull (Rosensweig, Ferrohydrodynamics, §5.2, the ferrohydrostatic
 * Bernoulli equation with the interface's normal stress):
 *
 *     Δρ g h − σ ∇²h = p₀ + μ₀ ∫₀ᴴ M dH
 *
 * In units of the capillary length l_c = √(σ / Δρ g) (1.3 mm, SPIKE_PITCH /
 * 2π, the same one the standing film is measured in) that is
 *
 *     h − ∇²h = P + K(x)
 *
 * with h = 0 on the contact line, which is the solver's own: the ferrofluid's
 * half-full line, the edge the plate already draws as a razor line. K is the
 * magnet's term, the film's (standing.ts, kelvin): μ₀∫M dH for a Langevin
 * liquid, ln(sinh ξ / ξ), at the film's scale, in Δρ g l_c. P is set two
 * ways at once:
 *
 *  - By the contact angle θ, with no field: a puddle wider than a few l_c is
 *    flat on top at 2 sin(θ/2), the exact height of a large sessile drop.
 *  - By the volume, with one: the magnet does not add ferrofluid, it moves
 *    it. K is taken relative to its mean over the ferrofluid, so the drop
 *    rises over the magnet and sinks away from it by as much. A drop
 *    dragged by a magnet leans toward it, its front taller than its back.
 *
 * Relief / 3D (macroRelief) is the contact angle: 0 lies flat, as before,
 * and 1 is a bead at 160°. The default 0.7 is 112°, a drop 1.66 l_c (2.1 mm)
 * high, which is an oil drop on clean glass under water.
 *
 * ## The solve
 *
 * Jacobi sweeps of that screened Poisson equation on the plate's grid, warm
 * started from the last frame: a drop moves a cell a frame at most, and the
 * equation's own length is l_c, 2.4 cells on 384², so a few dozen sweeps a
 * frame follow it. The first frame in from cold takes more (FerroDrop.ts).
 * The contact line is a penalty, h pulled to nothing where the phase is
 * under half (Peskin's fictitious domain), so the drop's edge follows the
 * phase's sub-cell ramp rather than a staircase of whole cells.
 *
 * Shortcuts, each a PLAN item (§29):
 *  - The small-slope form of the surface's curvature (∇²h, not the full
 *    mean curvature), with the plateau set to the exact 2 sin(θ/2): the
 *    shape's edge rises over l_c as a large drop's does, but its slope at
 *    the contact line is not θ. A drop smaller than l_c comes out lower
 *    than its spherical cap.
 *  - The picture's drop is taller than the solver's: the solver carries a
 *    full cell as a layer 0.3 l_c deep (FILM_H0), and the picture stands the
 *    same footprint up to its sessile height. The volume the magnet moves
 *    is the picture's, held to its mean over all the ferrofluid on the
 *    plate, not drop by drop.
 *  - The magnets' field from the plate's uniforms, at the default Magnet
 *    Size's radius.
 */
import { SPIKES_WGSL, SPIKE_PITCH } from './spikes';
import { FILM_H0, PHASE_VIEW_TOP } from './standing';
import { DISH_GAP_FIELD_UV, DISH_GAP_METRES, DISH_METRES, DISH_REST_GAP } from '../../lib/turntable';

const W = '@compute @workgroup_size(8, 8)';

/*
  The solve's arguments: the plate's grid, l_c in its cells, the drop's
  height on a wide flat top (2 sin θ/2, in l_c), the magnet's pull in the
  film's units, the Langevin scale, the rest plateau cap (0.95 GAP_LC),
  the magnets' radius, and l_c per gap unit (GAP_LC / DISH_REST_GAP) to
  convert the live squeeze field into l_c; followed by the magnets.
*/
const ARGS = /* wgsl */ `
struct DropArgs {
  grid: vec4f,   // n, l_c in cells, the plateau's height (l_c), the pull's scale
  more: vec4f,   // the Langevin scale, the rest plateau cap (l_c), the magnet's radius, l_c per gap unit
  mags: array<vec4f, 4>,
};
@group(0) @binding(0) var<uniform> A: DropArgs;
fn magnetRadius() -> f32 { return A.more.z; }
`;

/*
  Where the ferrofluid is (chi, 1 inside the half-full line) and the
  magnet's term there. The magnets' fields add as shares of the hand's at
  the glass, which is how the solver's own film sums them.
*/
const SOURCE = /* wgsl */ `${ARGS}${SPIKES_WGSL}
@group(0) @binding(1) var view: texture_2d<u32>;
@group(0) @binding(2) var dst: texture_storage_2d<rg32float, write>;
fn kelvin(x: f32) -> f32 {
  if (x < 0.01) { return x * x / 6.0; }
  return x + log((1.0 - exp(-2.0 * x)) / (2.0 * x));
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = u32(A.grid.x);
  if (id.x >= n || id.y >= n) { return; }
  let phase = unpack2x16unorm(textureLoad(view, vec2i(id.xy), 0).x).x * ${PHASE_VIEW_TOP}.0;
  let chi = clamp((phase - 0.2) / 0.6, 0.0, 1.0);
  let p = (vec2f(id.xy) + 0.5) / f32(n);
  // The magnets' fields add as vectors (PLAN 38k; until then their |B| did).
  let b = magnetsShare(p, A.mags[0], array<vec4f, 3>(A.mags[1], A.mags[2], A.mags[3]));
  textureStore(dst, vec2i(id.xy), vec4f(chi, kelvin(b / A.more.x), 0.0, 0.0));
}`;

/*
  The magnet's term's mean over the ferrofluid, so the field moves the drop's
  volume rather than adding to it: one workgroup, each thread a stride of
  the grid, then a tree.
*/
const MEAN = /* wgsl */ `${ARGS}
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var<storage, read_write> mean: array<f32, 2>;
var<workgroup> sums: array<vec2f, 256>;
@compute @workgroup_size(256) fn main(@builtin(local_invocation_index) t: u32) {
  let n = u32(A.grid.x);
  var s = vec2f(0.0);
  for (var i = t; i < n * n; i += 256u) {
    let c = textureLoad(src, vec2i(i32(i % n), i32(i / n)), 0).xy;
    s += vec2f(c.x, c.x * c.y);
  }
  sums[t] = s;
  workgroupBarrier();
  for (var w = 128u; w > 0u; w >>= 1u) {
    if (t < w) { sums[t] += sums[t + w]; }
    workgroupBarrier();
  }
  if (t == 0u) { mean[0] = sums[0].x; mean[1] = sums[0].y / max(sums[0].x, 1e-6); }
}`;

/*
  One Jacobi sweep of h − ∇²h = P + K − K̄ inside the drop, h pulled to
  nothing outside it. In cells, with L = l_c in cells:
  (4 + 1/L² + κ(1 − chi)) h = Σ neighbours + chi (P + K − K̄) / L².
  κ (40) is the contact line's penalty: on the half-full line itself a cell
  holds a sixth of its neighbours' mean, a fifth full nothing.
*/
const RELAX = /* wgsl */ `${ARGS}
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var<storage, read> mean: array<f32, 2>;
@group(0) @binding(3) var hin: texture_2d<f32>;
@group(0) @binding(4) var hout: texture_storage_2d<r32float, write>;
fn hAt(q: vec2i, n: i32) -> f32 { return textureLoad(hin, clamp(q, vec2i(0), vec2i(n - 1)), 0).x; }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(A.grid.x);
  let q = vec2i(id.xy);
  if (q.x >= n || q.y >= n) { return; }
  let c = textureLoad(src, q, 0).xy;
  let L = A.grid.y;
  let a = 1.0 / (L * L);
  // The drop's unsqueezed sessile+magnetic target: bounded by the rest plateau
  // cap without throwing the magnet's positive volume shift away. Any excess
  // above the live glass gap is spread conservatively to neighbours below.
  let s = max(min(A.grid.z, A.more.y) + A.grid.w * (c.y - mean[1]), 0.0);
  let nb = hAt(q + vec2i(1, 0), n) + hAt(q - vec2i(1, 0), n) + hAt(q + vec2i(0, 1), n) + hAt(q - vec2i(0, 1), n);
  let h = (nb + c.x * s * a) / (4.0 + a + 40.0 * (1.0 - c.x));
  textureStore(hout, q, vec4f(h, 0.0, 0.0, 0.0));
}`;

/*
  Squeezing a drop under the live top glass (PLAN 29a-11): a drop pressed by a
  glass spreads sideways and keeps every bit of its volume, V = ∫h dA, with
  nothing above the ceiling b = 0.95 * gap_live. In the Baiocchi obstacle
  formulation of Hele-Shaw squeeze, the integrated contact pressure φ ≥ 0
  satisfies φ(h₀ + Δφ − b) = 0 with h = h₀ + Δφ ≤ b. Because Δφ is in exact
  discrete divergence form with Neumann boundaries, Σ h = Σ h₀ identically
  to floating-point rounding regardless of how far the drop spreads. Solved
  by 4-level full-multigrid Red-Black SOR so wide puddles converge in one
  frame on any grid.
*/
const RHS = /* wgsl */ `${ARGS}
@group(0) @binding(1) var hin: texture_2d<f32>;
@group(0) @binding(2) var view: texture_2d<u32>;
@group(0) @binding(3) var<storage, read_write> rhs: array<f32>;
@group(0) @binding(4) var<storage, read_write> phi: array<f32>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(A.grid.x);
  let q = vec2i(id.xy);
  if (q.x >= n || q.y >= n) { return; }
  let i = q.y * n + q.x;
  let h0 = textureLoad(hin, q, 0).x;
  let gap = max(unpack2x16unorm(textureLoad(view, q, 0).w).x * 0.06, 0.001) * A.more.w;
  rhs[i] = h0 - 0.95 * gap;
  phi[i] = 0.0;
}`;

const DOWN = /* wgsl */ `
struct GridArgs { fn_: u32, cn: u32, pad0: u32, pad1: u32 };
@group(0) @binding(0) var<uniform> G: GridArgs;
@group(0) @binding(1) var<storage, read> fineRhs: array<f32>;
@group(0) @binding(2) var<storage, read_write> coarseRhs: array<f32>;
@group(0) @binding(3) var<storage, read_write> coarsePhi: array<f32>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let cn = i32(G.cn); let fn_ = i32(G.fn_);
  let cx = i32(id.x); let cy = i32(id.y);
  if (cx >= cn || cy >= cn) { return; }
  let fx = cx * 2; let fy = cy * 2;
  let s = fineRhs[fy * fn_ + fx] + fineRhs[fy * fn_ + fx + 1]
        + fineRhs[(fy + 1) * fn_ + fx] + fineRhs[(fy + 1) * fn_ + fx + 1];
  let ci = cy * cn + cx;
  coarseRhs[ci] = s;
  coarsePhi[ci] = 0.0;
}`;

const SOR = /* wgsl */ `
struct SorArgs { n: u32, parity: u32, w: f32, pad: u32 };
@group(0) @binding(0) var<uniform> S: SorArgs;
@group(0) @binding(1) var<storage, read> rhs: array<f32>;
@group(0) @binding(2) var<storage, read_write> phi: array<f32>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(S.n);
  let y = i32(id.y);
  let x = i32(id.x) * 2 + ((y ^ i32(S.parity)) & 1);
  if (x >= n || y >= n) { return; }
  let i = y * n + x;
  let xp = min(x + 1, n - 1); let xm = max(x - 1, 0);
  let yp = min(y + 1, n - 1); let ym = max(y - 1, 0);
  let nb = phi[y * n + xp] + phi[y * n + xm] + phi[yp * n + x] + phi[ym * n + x];
  phi[i] = max(0.0, (1.0 - S.w) * phi[i] + S.w * (rhs[i] + 0.25 * nb));
}`;

const UP = /* wgsl */ `
struct GridArgs { fn_: u32, cn: u32, pad0: u32, pad1: u32 };
@group(0) @binding(0) var<uniform> G: GridArgs;
@group(0) @binding(1) var<storage, read> coarsePhi: array<f32>;
@group(0) @binding(2) var<storage, read_write> finePhi: array<f32>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let fn_ = i32(G.fn_); let cn = i32(G.cn);
  let fx = i32(id.x); let fy = i32(id.y);
  if (fx >= fn_ || fy >= fn_) { return; }
  let ux = (f32(fx) + 0.5) * 0.5 - 0.5;
  let uy = (f32(fy) + 0.5) * 0.5 - 0.5;
  let x0 = clamp(i32(floor(ux)), 0, cn - 1);
  let y0 = clamp(i32(floor(uy)), 0, cn - 1);
  let x1 = min(x0 + 1, cn - 1);
  let y1 = min(y0 + 1, cn - 1);
  let tx = clamp(ux - f32(x0), 0.0, 1.0);
  let ty = clamp(uy - f32(y0), 0.0, 1.0);
  let a = coarsePhi[y0 * cn + x0]; let b = coarsePhi[y0 * cn + x1];
  let c = coarsePhi[y1 * cn + x0]; let d = coarsePhi[y1 * cn + x1];
  finePhi[fy * fn_ + fx] = mix(mix(a, b, tx), mix(c, d, tx), ty);
}`;

const SQUEEZE = /* wgsl */ `${ARGS}
@group(0) @binding(1) var hin: texture_2d<f32>;
@group(0) @binding(2) var<storage, read> phi: array<f32>;
@group(0) @binding(3) var hout: texture_storage_2d<r32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(A.grid.x);
  let q = vec2i(id.xy);
  if (q.x >= n || q.y >= n) { return; }
  let i = q.y * n + q.x;
  let xp = min(q.x + 1, n - 1); let xm = max(q.x - 1, 0);
  let yp = min(q.y + 1, n - 1); let ym = max(q.y - 1, 0);
  let nb = phi[q.y * n + xp] + phi[q.y * n + xm] + phi[yp * n + q.x] + phi[ym * n + q.x];
  let h = textureLoad(hin, q, 0).x + 0.25 * (nb - 4.0 * phi[i]);
  textureStore(hout, q, vec4f(max(h, 0.0), 0.0, 0.0, 0.0));
}`;

/*
  The packed flow (pack.ts, packVel) with the drop's height in its third
  channel, which the display reads (FERRO_DROP_WGSL): the solve's height,
  and on it the standing film's domes, a cell past full being a dome that
  much taller than the layer (FILM_H0 l_c a full cell), clamped at the live
  gap so the drawn drop never passes through the cover glass. Its fourth
  channel is 2 where packVel writes 1: the display draws the drop only where
  a surface was solved this frame (dropSolved). Without it, the first frames
  into the closeup while the kernels build behind the show would light a
  flat surface (z 0), which reflects almost nothing, and the drop would go
  flat black where the old glint used to be.
*/
const PACK = /* wgsl */ `
struct PackArgs { n: f32, gapScale: f32, pad: vec2f };
@group(0) @binding(0) var<uniform> A: PackArgs;
@group(0) @binding(1) var vel: texture_2d<f32>;
@group(0) @binding(2) var h: texture_2d<f32>;
@group(0) @binding(3) var view: texture_2d<u32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba16float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u32(A.n) || id.y >= u32(A.n)) { return; }
  let q = vec2i(id.xy);
  let v = textureLoad(vel, q, 0).xy;
  let pv = textureLoad(view, q, 0);
  let phase = unpack2x16unorm(pv.x).x * ${PHASE_VIEW_TOP}.0;
  let gap = max(unpack2x16unorm(pv.w).x * 0.06, 0.001) * A.gapScale;
  let z = min(textureLoad(h, q, 0).x + ${FILM_H0} * max(phase - 1.0, 0.0), gap);
  textureStore(dst, q, vec4f(clamp(v, vec2f(-60000.0), vec2f(60000.0)), z, 2.0));
}`;

/* The plate's gap (lib/turntable.ts DISH_GAP_METRES, PLAN 38r), in l_c: the most a drop can stand before the top glass (gpu/ferroDrop.ts). */
export function gapLc(gapMetres = DISH_GAP_METRES): number {
  return gapMetres / DISH_METRES / (SPIKE_PITCH / (2 * Math.PI));
}
export const GAP_LC = gapLc();
export const DROP_KERNELS = {
  dropSource: SOURCE,
  dropMean: MEAN,
  dropRelax: RELAX,
  dropRhs: RHS,
  dropDown: DOWN,
  dropSor: SOR,
  dropUp: UP,
  dropSqueeze: SQUEEZE,
  packVelDrop: PACK,
} as const;

/*
  The ferrofluid's refractive index, by Maxwell Garnett: 8% by volume of
  magnetite (n 2.4 + 0.6i) in a hydrocarbon carrier (1.45) is 1.52 + 0.03i.
  The imaginary part is what makes it black (it takes everything the surface
  does not reflect within a few tens of microns) and adds a ten-thousandth
  to the reflectance, so it is left out. Seen from the water the surface
  reflects 0.45% straight on, more toward grazing (Fresnel): a black gloss
  under water is darker than one in air (4.3%), which is why it takes
  bright lights to see its shape.
*/
const N_WATER = 1.333;
const N_FERRO = 1.52;
/*
  The lights, as a macro photographer lights a wet black subject: a large
  softbox up and to the left of the frame (where the plate's glint has
  always been), a panel close in, about 70° by 50° of sky, hotter in its middle as a real
  one is, and a long strip low on the other side to draw the far rim; each
  as bright as a lamp's face is against the dye it lights (200 and 110
  times a white the plate draws at 1), so that through 0.45% of reflectance
  the key is a window near 0.9. Round them a dim tent, 1.5 overhead and 6
  at the horizon: through the same 0.45% it is a grey just above black,
  which is all a black gloss shows of a room. Seen from under the water the
  tent's horizon is the edge of Snell's window, where the drop's slope
  reaches 24°; past it the drop mirrors the plate instead. Straight up is
  the camera's own lens, the dark spot on the top of every dome in a macro
  photograph.
*/
const ROOM = { top: 1.5, horizon: 6 };
const KEY = { radiance: 200, tanU: Math.tan((35 * Math.PI) / 180), tanV: Math.tan((25 * Math.PI) / 180) };
const STRIP = { radiance: 110, tanU: Math.tan((40 * Math.PI) / 180), tanV: Math.tan((4 * Math.PI) / 180), elevation: (20 * Math.PI) / 180 };

/**
 * The display's drawing of the drop (DISPLAY_MAIN, the ferrofluid's block):
 * what a camera above the top glass sees of the drop's surface. Needs the
 * display's bindings (vel0, layer0) and its decode.
 */
export const FERRO_DROP_WGSL = /* wgsl */ `
const LC_UV = ${SPIKE_PITCH / (2 * Math.PI)};
const DROP_N_WATER = ${N_WATER};
const DROP_N_FERRO = ${N_FERRO};

/*
  The drop's surface height at uv, in l_c (FerroDrop's solve, packed into
  the flow's third channel), through a cubic B-spline: the reflection turns
  the surface's curvature into the shape of every highlight, and through the
  plate's Catmull-Rom (continuous in slope, not in curvature) each cell's
  edge was a kink in the key's window and the strip's arc drew a ring at
  every cell. The B-spline is continuous in curvature, at the cost of
  softening the surface by about a cell, which is under l_c on every grid
  the app runs. Four bilinear reads (Sigg and Hadwiger's form).
*/
fn dropHeight(uv: vec2f) -> f32 {
  let n = U.gridSize;
  let p = uv * n - 0.5;
  let i = floor(p);
  let f = p - i;
  let f2 = f * f; let f3 = f2 * f;
  let w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
  let w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  let w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
  let w3 = f3 / 6.0;
  let g0 = w0 + w1; let g1 = w2 + w3;
  let h0 = (i - 0.5 + w1 / g0) / n; let h1 = (i + 1.5 + w3 / g1) / n;
  let a = tex2(vel0, vec2f(h0.x, h0.y)).z; let b = tex2(vel0, vec2f(h1.x, h0.y)).z;
  let c = tex2(vel0, vec2f(h0.x, h1.y)).z; let d = tex2(vel0, vec2f(h1.x, h1.y)).z;
  return g0.y * (g0.x * a + g1.x * b) + g1.y * (g0.x * c + g1.x * d);
}

/* 1 where this frame's flow was packed with a solved surface (packVelDrop writes 2 in .w, packVel 1), else 0. */
fn dropSolved(uv: vec2f) -> f32 { return clamp(tex2(vel0, uv).w - 1.0, 0.0, 1.0); }

/*
  Fresnel's reflectance for unpolarised light at a dielectric, from the side
  of index 1 to the side of relative index m, at cos c of incidence (the
  exact form, not Schlick's: past 60° Schlick's runs a quarter low at m 1.2).
*/
fn fresnel(c: f32, m: f32) -> f32 {
  let g2 = m * m - 1.0 + c * c;
  if (g2 <= 0.0) { return 1.0; }
  let g = sqrt(g2);
  let a = (g - c) / (g + c);
  let b = (c * (g + c) - 1.0) / (c * (g - c) + 1.0);
  return 0.5 * a * a * (1.0 + b * b);
}

/* A rectangular light facing the plate from direction d, seen along R: 1 at its middle, edges a degree or two soft. */
fn softbox(R: vec3f, d: vec3f, tu: f32, tv: f32) -> f32 {
  let w = dot(R, d);
  if (w <= 0.0) { return 0.0; }
  let t1 = normalize(vec3f(-d.y, d.x, 0.0));
  let t2 = cross(d, t1);
  let u = abs(dot(R, t1) / w);
  let v = abs(dot(R, t2) / w);
  let box = smoothstep(tu + 0.03, tu - 0.03, u) * smoothstep(tv + 0.03, tv - 0.03, v);
  // A diffuser's falloff: the middle half again as bright as its edge.
  return box * (1.0 - 0.35 * clamp(max(u / tu, v / tv), 0.0, 1.0));
}

/* The room above the plate along R (in the air, z up), split into ambient tent and bright softboxes. */
fn studioParts(R: vec3f, key: vec3f) -> array<vec3f, 2> {
  let lens = 1.0 - smoothstep(0.9877, 0.9962, R.z);
  let ambient = vec3f(${ROOM.top.toFixed(1)} + ${(ROOM.horizon - ROOM.top).toFixed(1)} * (1.0 - R.z)) * lens;
  let away = -normalize(key.xy);
  let strip = vec3f(away * ${Math.cos(STRIP.elevation)}, ${Math.sin(STRIP.elevation)});
  let lights = vec3f(1.0, 0.97, 0.92) * ${KEY.radiance.toFixed(1)} * softbox(R, key, ${KEY.tanU}, ${KEY.tanV})
             + vec3f(0.92, 0.96, 1.0) * ${STRIP.radiance.toFixed(1)} * softbox(R, strip, ${STRIP.tanU}, ${STRIP.tanV});
  return array<vec3f, 2>(ambient, lights);
}

fn studio(R: vec3f, key: vec3f) -> vec3f {
  let p = studioParts(R, key);
  return p[0] + p[1];
}

/* Specular key/strip softbox light separated out of ferroDropSeen when SPEC_OUT > 0.5 (PLAN 47d-2). */
var<private> ferroDropSpec: vec3f = vec3f(0.0);
var<private> ferroDropZ: f32 = 0.5;

/*
  The light the dye column at uv lets through, one way across the whole gap:
  the decode's own unit absorbance and amount (decodeFluidRaw), whatever the
  look's ground, since the drop is seen in reflection through the dye.
*/
fn dyeColumnAt(uv: vec2f) -> vec3f {
  let raw = textureBicubic(layer0, uv);
  let total = decodeDensity(raw.a);
  if (total < 0.001 / DENSITY_SCALE) { return vec3f(1.0); }
  let unit = exp(-vec3f(decodeDensity(raw.r), decodeDensity(raw.g), decodeDensity(raw.b)) / total);
  let amount = mix(total * 2.8, max(0.0, total - U.filmLevel) * U.filmGain, clamp(U.macroOn, 0.0, 1.0));
  return pow(max(unit, vec3f(1e-4)), vec3f(amount));
}

/* The plate as the camera sees it at uv: the dye on its ground, as the display composites it. */
fn plateSeen(uv: vec2f, bg: vec3f) -> vec3f {
  let keep = dyeThrough;
  let f = decodeFluid(layer0, uv, 0.0, false);
  let c = onGround(bg, f, dyeThrough);
  dyeThrough = keep;
  return c;
}

/*
  What the camera sees of the drop's surface at fuv: the room, the key and
  the plate round it reflected in the curved surface, seen back through the
  dyed water above it.

  The camera is far overhead, so the eye ray is straight down. Its
  reflection off the surface (normal from the height's slope) leaves into
  the water, and out through the flat top glass into the room, bent by
  Snell. Past 48.6° from straight up it cannot leave: it reflects whole off
  the top glass and comes down onto the plate a few millimetres off, so a
  drop's steep shoulders show the colours round it. A ray turned downward
  (a side steeper than 45°) lands on the glass beside the drop.

  The dye: the water over the drop is the gap less the drop's height, and
  the light goes down through it and back up, so the reflection is filtered
  by the column's dye to the power 2(1 − h/gap): the top of a tall drop is
  the clearest, its foot the most coloured. \`gapUnits\` is the plate's view
  of the gap, in gap units (0.03 at rest); in l_c it is that times the plate
  widths in a unit (lib/turntable.ts DISH_GAP_FIELD_UV, PLAN 38r) over LC_UV.

  In light, then as a camera records it (PLAN 29a-13). The owner, 2026-11-01,
  after the films of Magnet Garden's domes: "Let's make sure we have 3d in
  the macro view". In the closeup each dome was a black blob with a dim dot
  on its top. The domes are steep cones (on a pool held over the hand's
  Magnet, 90% of a dome's surface is past Snell's window or faces down), so
  what most of a dome shows is the lamp-lit liquid round it, mirrored at
  Fresnel's 0.5 to 4%: that is how a black gloss under water shows its
  shape. But the plate's colours are display values, which the canvas
  shows as they are (an sRGB-encoded frame, the app's whole look tuned in
  them), and the reflection multiplied them as if they were light: 2% of a
  white came out 5 of 255, where a camera records 2% of a white at about 39.
  The domes' sides went to one black and only the key's glint on the top
  was left. So the plate's colour is taken back to light (a 2.2 power, the
  display's own curve near enough at these levels), the reflection worked
  there, and the result encoded as a camera's frame is. The studio's
  lights are radiances already, in the pad's units, whose white is 1 both
  ways. Measured in the lab on that pool at 6x (npm run ferrodrop 12, 13,
  over the pixels past 1.5 full): the domes' brightest channel 2 of 255 in
  the middle and 1 to 6 across, now 23 and 7 to 38; the key's glint on a plain drop moves from 0.9 to 0.95,
  and the plate at 1x does not change, since the drop is drawn only in the
  closeup. A flat top (a pool, a wide drop) sees the dim tent through
  Snell's window at 0.43%, which was 2 of 255 and is now about 26 before
  the dye over it: a black gloss under water is a very dark grey to a
  camera, not nothing. The bubbles' walls in the closeup now work the
  same way (plate/bubblesDrops.ts, closeupDepth.ts, PLAN 38h-12).
*/
fn ferroDropSeen(fuv: vec2f, key: vec3f, bg: vec3f, gapUnits: f32) -> vec3f {
  let gapLc = gapUnits * ${DISH_GAP_FIELD_UV} / LC_UV;
  let e = 0.5 / U.gridSize;
  let h = dropHeight(fuv);
  let hx = (dropHeight(fuv + vec2f(e, 0.0)) - dropHeight(fuv - vec2f(e, 0.0))) / (2.0 * e) * LC_UV;
  let hy = (dropHeight(fuv + vec2f(0.0, e)) - dropHeight(fuv - vec2f(0.0, e))) / (2.0 * e) * LC_UV;
  let N = normalize(vec3f(-hx, -hy, 1.0));
  let Rw = vec3f(2.0 * N.z * N.xy, 2.0 * N.z * N.z - 1.0);
  let F = fresnel(N.z, DROP_N_FERRO / DROP_N_WATER);
  let sinw = length(Rw.xy);
  let dir = select(vec2f(0.0), Rw.xy / max(sinw, 1e-6), sinw > 1e-6);
  let above = max(gapLc - h, 0.0);
  var seen: vec3f;
  var dropLights = vec3f(0.0);
  if (Rw.z > 0.0 && sinw * DROP_N_WATER < 1.0) {
    let sa = sinw * DROP_N_WATER;
    let sp = studioParts(vec3f(dir * sa, sqrt(1.0 - sa * sa)), key);
    seen = sp[0];
    dropLights = sp[1];
    if (SPEC_OUT <= 0.5) { seen += dropLights; }
  } else if (Rw.z > 0.0) {
    let travel = sinw / Rw.z * (above + gapLc);
    seen = pow(max(plateSeen(fuv + dir * travel * LC_UV, bg), vec3f(0.0)), vec3f(2.2));
  } else {
    let travel = h * sinw / max(-Rw.z, 0.05);
    seen = pow(max(plateSeen(fuv + dir * travel * LC_UV, bg), vec3f(0.0)), vec3f(2.2));
  }
  let dye = pow(dyeColumnAt(fuv), vec3f(2.0 * above / max(gapLc, 1e-3)));
  ferroDropSpec = F * dropLights * dye;
  ferroDropZ = clamp(h / max(gapLc, 1e-3), 0.1, 1.0);
  return pow(max(F * seen * dye, vec3f(0.0)), vec3f(1.0 / 2.2));
}
`;
