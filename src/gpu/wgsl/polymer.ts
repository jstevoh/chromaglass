/**
 * The elastic liquid's kernels (PLAN 34a-22-polymer; the model and its
 * measured numbers are in lib/polymer.ts, the buffers in gpu/polymerPlate.ts).
 *
 * Two textures hold the threads' stretch C, a symmetric 3 by 3 tensor that is
 * the identity at rest:
 *
 *   plane  (Cxx, Cxy, Cyy, other)  what the lens reads; other is how much of the
 *                                  cell is ferrofluid or oil, which hold no threads
 *   glass  (Cxz, Cyz, Czz, 0)      the lean of the threads from glass to glass, and
 *                                  their stretch through the depth
 *
 * `polymerStep` moves it on by one step: carried by the flow, stretched by
 * it, and forgetting. `polymerPush` turns its divergence into the speed that
 * push would hold the liquid to against the glass, and `polymerSettle`
 * (run several times) makes that speed one the liquid can take in a step.
 *
 * Cells outside the round dish hold what the nearest cell inside it does.
 * The dish's wall is not a place the threads are at rest, so a rest value
 * there would pull on the liquid beside it with a stress that is not there;
 * a copied value has no gradient across the wall, which is no pull at all.
 */
import { DISH_GAP_FIELD_METRES, DISH_GAP_METRES, OPEN_RIM } from '../../lib/turntable';
import { POLYMER_ALPHA, POLYMER_LAMBDA, POLYMER_MODULUS, POLYMER_N, POLYMER_RMS_SHEAR, POLYMER_SOLVENT } from '../../lib/polymer';

export type PolymerKernel = 'polymerStep' | 'polymerPush' | 'polymerSettle';

/**
 * The most the push may smooth itself over one step, in cells squared. A
 * stretched thread is a spring: a push that bends the flow is undone by the
 * stretch that flow makes, and at a hand's speed that happens in far less
 * than one step. Worked out forward the two would throw each other apart, so
 * the push is solved backward (polymerSettle), and this is the stiffest
 * spring the sweeps below settle. Stiffer than this the liquid is taken as
 * that much slower to move, never as stronger.
 */
export const POLYMER_STIFF_MAX = 16;
/** Full sweeps of polymerSettle a step: red cells, then black. */
export const POLYMER_SWEEPS = 6;

/**
 * Over-relaxation for each half sweep, by Chebyshev's rule (Press and others,
 * Numerical Recipes, 19.5), for the stiffest spring above.
 */
export function polymerOmega(): number[] {
  const rho2 = (4 * POLYMER_STIFF_MAX / (1 + 4 * POLYMER_STIFF_MAX)) ** 2;
  const out: number[] = [1];
  for (let i = 1; i < POLYMER_SWEEPS * 2; i++) out.push(1 / (1 - rho2 * out[i - 1] / (i === 1 ? 2 : 4)));
  return out;
}

const f = (v: number) => {
  const s = v.toPrecision(9);
  return /[.e]/.test(s) ? s : `${s}.0`;
};

const HEADER = /* wgsl */ `
struct PolymerArgs {
  // travel: plate widths a speed of 1 moves in this step; keep: what one step leaves of a stress, exp(-dt / lambda);
  // seconds: the step; dish: the dish across, metres.
  travel: f32, keep: f32, seconds: f32, dish: f32,
};
@group(0) @binding(0) var<uniform> A: PolymerArgs;
const N: i32 = ${POLYMER_N};
const NF: f32 = ${f(POLYMER_N)};
const ALPHA: f32 = ${f(POLYMER_ALPHA)};
`;

export const POLYMER_KERNELS: Record<PolymerKernel, string> = {
  /*
    Half the step's stretch, all of its forgetting, half the stretch again
    (Strang's splitting). Taken one after the other, whole, the two came out
    5% low at 35 turns of shear a second and 10% at 140; split this way the
    steady stress is right to three figures at every speed the dish has
    (`npm run polymerstress`, against Giesekus's own solution), at the same cost.
    The stretch is a matrix and its transpose around C, which cannot make a
    length negative whatever the flow does, and the forgetting is the exact
    solution of Giesekus's relaxation over the step.
  */
  polymerStep: `${HEADER}
@group(0) @binding(1) var plane: texture_2d<f32>;
@group(0) @binding(2) var glass: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var gap: texture_2d<f32>;
@group(0) @binding(5) var planeOut: texture_storage_2d<rgba32float, write>;
@group(0) @binding(6) var glassOut: texture_storage_2d<rgba32float, write>;
@group(0) @binding(7) var ferro: texture_2d<f32>;
@group(0) @binding(8) var oil: texture_2d<f32>;

fn bil(t: texture_2d<f32>, uv: vec2f) -> vec4f {
  let size = vec2i(textureDimensions(t));
  let p = clamp(uv * vec2f(size) - 0.5, vec2f(0.0), vec2f(size - 1));
  let i = vec2i(floor(p));
  let w = p - floor(p);
  let j = min(i + 1, size - 1);
  return mix(mix(textureLoad(t, i, 0), textureLoad(t, vec2i(j.x, i.y), 0), w.x),
             mix(textureLoad(t, vec2i(i.x, j.y), 0), textureLoad(t, j, 0), w.x), w.y);
}
// The step's displacement here, in plate widths.
fn moved(uv: vec2f) -> vec2f { return bil(vel, uv).xy * A.travel; }

struct Threads { plane: vec3f, glass: vec3f };
fn whole(c: Threads) -> mat3x3f {
  return mat3x3f(c.plane.x, c.plane.y, c.glass.x, c.plane.y, c.plane.z, c.glass.y, c.glass.x, c.glass.y, c.glass.z);
}
// A tensor of real lengths: every direction's mean square is above nothing.
fn real(m: mat3x3f) -> bool {
  return m[0][0] > 0.0 && m[0][0] * m[1][1] - m[0][1] * m[0][1] > 0.0 && determinant(m) > 0.0;
}

/*
  Where this liquid was a step ago, read with a cubic (Catmull and Rom) held
  inside what its four neighbours hold. Read straight (bilinear) every step
  blurs a little, and the stress of a stir lives two seconds, 120 steps: the
  threads of it, a few cells wide, came out as smoke. A cubic can undershoot
  a tensor into one with no real lengths, and there the straight read stands.
*/
fn carried(uv: vec2f) -> mat3x3f {
  let p = uv * NF - 0.5;
  let i = vec2i(floor(p));
  let t = p - floor(p);
  let w0 = t * (-0.5 + t * (1.0 - 0.5 * t));
  let w1 = 1.0 + t * t * (-2.5 + 1.5 * t);
  let w2 = t * (0.5 + t * (2.0 - 1.5 * t));
  let w3 = t * t * (-0.5 + 0.5 * t);
  let wx = vec4f(w0.x, w1.x, w2.x, w3.x);
  let wy = vec4f(w0.y, w1.y, w2.y, w3.y);
  var cubic = Threads(vec3f(0.0), vec3f(0.0));
  var flat = Threads(vec3f(0.0), vec3f(0.0));
  var lo = Threads(vec3f(1e9), vec3f(1e9));
  var hi = Threads(vec3f(-1e9), vec3f(-1e9));
  for (var y = 0; y < 4; y++) {
    for (var x = 0; x < 4; x++) {
      let q = clamp(i + vec2i(x - 1, y - 1), vec2i(0), vec2i(N - 1));
      let a = textureLoad(plane, q, 0).xyz;
      let b = textureLoad(glass, q, 0).xyz;
      let w = wx[x] * wy[y];
      cubic.plane += w * a; cubic.glass += w * b;
      if (x == 1 || x == 2) && (y == 1 || y == 2) {
        let s = select(1.0 - t.x, t.x, x == 2) * select(1.0 - t.y, t.y, y == 2);
        flat.plane += s * a; flat.glass += s * b;
        lo.plane = min(lo.plane, a); lo.glass = min(lo.glass, b);
        hi.plane = max(hi.plane, a); hi.glass = max(hi.glass, b);
      }
    }
  }
  cubic.plane = clamp(cubic.plane, lo.plane, hi.plane);
  cubic.glass = clamp(cubic.glass, lo.glass, hi.glass);
  let m = whole(cubic);
  if (real(m)) { return m; }
  return whole(flat);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let at = vec2i(id.xy);
  if (at.x >= N || at.y >= N) { return; }
  var uv = (vec2f(at) + 0.5) / NF - 0.5;
  let r = length(uv);
  let rim = ${f(OPEN_RIM)} - 1.0 / NF;
  if (r > rim) { uv *= rim / r; }
  uv += 0.5;

  let here = moved(uv);
  var C = carried(uv - moved(uv - 0.5 * here));

  // The flow's stretch over half this step: across the dish by its gradient, from glass to glass by its shear.
  let d = 1.0 / NF;
  let gx = clamp((moved(uv + vec2f(d, 0.0)) - moved(uv - vec2f(d, 0.0))) * (0.5 * NF), vec2f(-1.0), vec2f(1.0));
  let gy = clamp((moved(uv + vec2f(0.0, d)) - moved(uv - vec2f(0.0, d))) * (0.5 * NF), vec2f(-1.0), vec2f(1.0));
  let h = max(bil(gap, uv).x * ${f(DISH_GAP_FIELD_METRES)}, 1e-4);
  let lean = clamp(${f(POLYMER_RMS_SHEAR)} * here * A.dish / h, vec2f(-60.0), vec2f(60.0));
  let F = mat3x3f(
    1.0 + 0.5 * gx.x, 0.5 * gx.y, 0.0,
    0.5 * gy.x, 1.0 + 0.5 * gy.y, 0.0,
    0.5 * lean.x, 0.5 * lean.y, 1.0 - 0.5 * clamp(gx.x + gy.y, -1.0, 1.0));
  let Ft = transpose(F);
  C = F * C * Ft;

  // Giesekus: dA/dt = -(A + alpha A^2) / lambda with A = C - 1, solved over the step.
  let one = mat3x3f(1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0);
  let S = C - one;
  let M = one + (ALPHA * (1.0 - A.keep)) * S;
  let inv = mat3x3f(cross(M[1], M[2]), cross(M[2], M[0]), cross(M[0], M[1])) * (1.0 / determinant(M));
  C = one + A.keep * (S * inv);
  C = F * C * Ft;

  // A number that is not one starts again at rest here, rather than spreading.
  let size = C[0][0] + C[1][1] + C[2][2];
  if (!(size > 0.0 && size < 1e6)) { C = one; }

  // The soap is in the water. A cell that is mostly ferrofluid or mostly oil has no threads to
  // stretch: it is at rest, so it shows no light and pulls on nothing, and the stress beside it
  // ends at its edge, where it pulls the edge as it does in a dish. Carried into the ferrofluid,
  // the threads a magnet's stir made there were a flat pale disc over the whole drop. Mostly, and
  // not by share: a cell of both kept a share of its stress every step, and a share of a share, 60
  // times a second, is none, in liquid that was nine parts in ten water.
  // How much of the cell they are goes out beside the stretch, for the lens to draw their edge by.
  let other = bil(ferro, uv).x + bil(oil, uv).x;
  if (other > 0.5) { C = one; }
  textureStore(planeOut, at, vec4f(C[0][0], 0.5 * (C[0][1] + C[1][0]), C[1][1], other));
  textureStore(glassOut, at, vec4f(0.5 * (C[0][2] + C[2][0]), 0.5 * (C[1][2] + C[2][1]), C[2][2], 0.0));
}`,

  /*
    The push, as a speed. In a gap a push F on each cubic metre holds the
    liquid to h^2 F / (12 eta) against the glass, and the solver takes speeds
    of that kind in with its other forces (fluid/cover.ts, besideForce): at
    the rest gap, which it then corrects to the gap each place has. The
    viscosity is this liquid's own where it is, its shear stress over its
    shear rate, which Giesekus's steady shear gives exactly as
    lambda G Czz / (1 + alpha tr(C - 1)). Held to the look's own viscosity
    instead, a look poured thin was thrown about by a spring made for a
    liquid fifty thousand times thicker.
  */
  polymerPush: `${HEADER}
@group(0) @binding(1) var plane: texture_2d<f32>;
@group(0) @binding(2) var<storage, read_write> push: array<vec4f>;
@group(0) @binding(3) var glass: texture_2d<f32>;

fn at(x: i32, y: i32) -> vec3f { return textureLoad(plane, clamp(vec2i(x, y), vec2i(0), vec2i(N - 1)), 0).xyz; }

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (p.x >= N || p.y >= N) { return; }
  let c = vec4f(textureLoad(plane, p, 0).xyz, textureLoad(glass, p, 0).z);
  let cell = A.dish / NF;
  let dx = (at(p.x + 1, p.y) - at(p.x - 1, p.y)) / (2.0 * cell);
  let dy = (at(p.x, p.y + 1) - at(p.x, p.y - 1)) / (2.0 * cell);
  let force = ${f(POLYMER_MODULUS)} * vec2f(dx.x + dy.y, dx.y + dy.z);
  let eta = ${f(POLYMER_SOLVENT)} + ${f(POLYMER_MODULUS * POLYMER_LAMBDA)} * max(c.w, 1e-6) / (1.0 + ALPHA * max(c.x + c.z + c.w - 3.0, 0.0));
  let ease = ${f(DISH_GAP_METRES * DISH_GAP_METRES / 12)} / eta;
  // How stiff the spring is over this step: the stretch along the threads, as a smoothing in cells squared.
  let most = 0.5 * (c.x + c.z) + length(vec2f(0.5 * (c.x - c.z), c.y));
  let stiff = ease * ${f(POLYMER_MODULUS)} * most * A.seconds / (cell * cell);
  let held = min(stiff, ${f(POLYMER_STIFF_MAX)});
  push[p.y * N + p.x] = vec4f(force * ease * (held / max(stiff, 1e-9)), held, 0.0);
}`,

  /*
    The speed after the spring has answered it: v - a lap(v) = push, half the
    cells at a time so each half reads the other's newest. It starts from last
    step's answer, which is most of the way there.
  */
  polymerSettle: `${HEADER}
@group(0) @binding(1) var<storage, read_write> push: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> speed: array<vec2f>;
// x: which half (0 red, 1 black); y: the over-relaxation.
@group(0) @binding(3) var<uniform> turn: vec4f;

fn v(x: i32, y: i32) -> vec2f { return speed[clamp(y, 0, N - 1) * N + clamp(x, 0, N - 1)]; }

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy);
  if (p.x >= N || p.y >= N || ((p.x + p.y) & 1) != i32(turn.x)) { return; }
  let i = p.y * N + p.x;
  let b = push[i];
  let was = speed[i];
  let now = (b.xy + b.z * (v(p.x - 1, p.y) + v(p.x + 1, p.y) + v(p.x, p.y - 1) + v(p.x, p.y + 1))) / (1.0 + 4.0 * b.z);
  let next = was + turn.y * (now - was);
  speed[i] = select(vec2f(0.0), next, dot(next, next) < 1e4);
}`,
};
