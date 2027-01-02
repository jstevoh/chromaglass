/**
 * The active liquid crystal's kernels (PLAN 34a-18, rebuilt as 34a-22-nematics).
 *
 * The model is Beris and Edwards' for a nematic in two dimensions, with the
 * active stress of Simha and Ramaswamy: rods that lie along a direction with no
 * head and no tail, pushed along by their own motors.
 *
 * State (`rgba32float`, NEMATIC_N squared):
 *   .r = Q_xx,  .g = Q_xy   Q = S/2 (cos 2t, sin 2t), t the rods' angle
 *   .b = S                  the order, 1 in a good nematic, 0 in a defect's core or in oil
 *   .a = charge             the winding round this cell's square: +1/2, -1/2 or 0
 *
 * What was wrong before. The field was solved, but its life was painted. A term
 * called bend drive turned the rods by a made-up function of the divergence of
 * Q; the flow's spin and strain came in at 0.06 and 0.05 of a second whatever
 * the plate's clock did; and the active flow carried the rods but turned none
 * of them, pushed no liquid, and was not a flow a liquid can have (it had a
 * divergence). So the defects moved, and nothing they did reached the dye.
 *
 * What it is now. The active stress is a force on the plate's own liquid, and
 * everything else follows from that one flow:
 *
 *   nematicFlow    the speed the rods' stress drives the liquid to, f = -Z div Q
 *                  against the glass's drag and the layer's own viscosity:
 *                  u - SCREEN^2 lap u = f (Brinkman), by a few Jacobi sweeps
 *                  from the last step's answer
 *   nematicDrive   that speed, laid into the plate's velocity ahead of its
 *                  solve (besideForce, fluid/cover.ts), so the pressure makes
 *                  it conserve liquid, oil drags on it, and the dye is stirred
 *   nematicStep    the rods carried, turned and lined up by the plate's flow
 *                  (its real gradient over the step, `travel`), ordered by
 *                  Landau's term, straightened by Frank's elasticity, laid
 *                  along the oil's edge
 *
 * Bundles buckle, tear into pairs of half-charge defects, and the pairs meet
 * and vanish, because that is what those equations do: no term asks for it.
 *
 * The edge. The grid wrapped round, so a defect leaving the plate's right came
 * in at its left. It now ends where the plate does, the rods there free to lie
 * as they like (no gradient across the edge).
 *
 * The carry is a cubic one. Between four cells a bilinear read blurs the field
 * by up to an eighth of a cell squared every step, 7 cells squared a second at
 * sixty steps: more than the elasticity itself.
 */
import {
  NEMATIC_ANCHOR_W,
  NEMATIC_ELASTIC_K,
  NEMATIC_LANDAU_A,
  NEMATIC_N,
  NEMATIC_SCREEN,
  NEMATIC_TUMBLE_LAMBDA,
} from '../../lib/nematic';
import { SOLVER_VEL_FORMAT } from './pack';

export { NEMATIC_N };

export type NematicKernel = 'nematicInit' | 'nematicStep' | 'nematicFlow' | 'nematicDrive';

const f = (v: number) => {
  const s = v.toPrecision(9);
  return /[.e]/.test(s) ? s : `${s}.0`;
};

const HEADER = /* wgsl */ `
struct NematicArgs {
  // a: n, dt (s), activity Z (cells^2/s), travel (plate uv a unit of velocity moves the liquid this step)
  a: vec4f,
  // b: seed, 1 with oil on the plate, the solver's velocity per cell a second of this grid, 0
  b: vec4f,
};
@group(0) @binding(0) var<uniform> A: NematicArgs;
`;

const LOAD_Q = /* wgsl */ `
// The rods at a cell, the edge's own past the edge: no gradient across it.
fn loadQ(p: vec2i, n: i32) -> vec2f {
  return textureLoad(qSrc, clamp(p, vec2i(0), vec2i(n - 1)), 0).xy;
}
`;

export const NEMATIC_KERNELS: Record<NematicKernel, string> = {
  /** A smooth opening with as many +1/2 defects as -1/2, the same for the same seed. */
  nematicInit: `${HEADER}
@group(0) @binding(1) var dst: texture_storage_2d<rgba32float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(A.a.x);
  let p = vec2i(id.xy);
  if (p.x >= n || p.y >= n) { return; }
  let uv = (vec2f(p) + 0.5) / f32(n);
  let c = (uv - 0.5) * 6.2831853;
  let ph = A.b.x * 0.73;
  let qxx = 0.34 * sin(c.x * 2.0 + cos(c.y * 2.0 + ph)) + 0.18 * cos((c.x - c.y) * 3.0 - ph * 0.5);
  let qxy = 0.34 * cos(c.y * 2.0 - sin(c.x * 2.0 - ph)) + 0.18 * sin((c.x + c.y) * 3.0 + ph * 0.5);
  let mag = length(vec2f(qxx, qxy));
  let s = clamp(2.0 * mag, 0.0, 1.0);
  let norm = select(vec2f(0.5, 0.0), vec2f(qxx, qxy) / max(mag, 1e-5) * (0.5 * s), mag > 1e-5);
  textureStore(dst, p, vec4f(norm.x, norm.y, s, 0.0));
}`,

  nematicStep: `${HEADER}
@group(0) @binding(1) var qSrc: texture_2d<f32>;
@group(0) @binding(2) var velTex: texture_2d<f32>;
@group(0) @binding(3) var oilMix: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
${LOAD_Q}
fn cubic(t: f32) -> vec4f {
  return vec4f(((-0.5 * t + 1.0) * t - 0.5) * t, (1.5 * t - 2.5) * t * t + 1.0, ((-1.5 * t + 2.0) * t + 0.5) * t, (0.5 * t - 0.5) * t * t);
}

// Catmull and Rom's cubic between sixteen cells (the header says why not four).
fn sampleQ(uv: vec2f, n: i32) -> vec2f {
  let q = uv * f32(n) - 0.5;
  let c = vec2i(floor(q));
  let wx = cubic(q.x - floor(q.x));
  let wy = cubic(q.y - floor(q.y));
  var sum = vec2f(0.0);
  for (var j = 0; j < 4; j++) {
    for (var i = 0; i < 4; i++) {
      sum += wx[i] * wy[j] * loadQ(c + vec2i(i - 1, j - 1), n);
    }
  }
  return sum;
}

// The plate's velocity and the oil's share at a plate uv, between four cells (a cell's middle is at (c + 0.5) / n).
fn loadVel(uv: vec2f) -> vec2f {
  let dims = vec2i(textureDimensions(velTex));
  if (dims.x <= 1) { return vec2f(0.0); }
  let q = uv * vec2f(dims) - 0.5;
  let c = vec2i(floor(q));
  let t = q - floor(q);
  let hi = dims - 1;
  let a = textureLoad(velTex, clamp(c, vec2i(0), hi), 0).xy;
  let b = textureLoad(velTex, clamp(c + vec2i(1, 0), vec2i(0), hi), 0).xy;
  let d = textureLoad(velTex, clamp(c + vec2i(0, 1), vec2i(0), hi), 0).xy;
  let e = textureLoad(velTex, clamp(c + vec2i(1, 1), vec2i(0), hi), 0).xy;
  return mix(mix(a, b, t.x), mix(d, e, t.x), t.y);
}

fn loadPhi(uv: vec2f) -> f32 {
  let dims = vec2i(textureDimensions(oilMix));
  if (dims.x <= 1) { return 0.0; }
  let q = uv * vec2f(dims) - 0.5;
  let c = vec2i(floor(q));
  let t = q - floor(q);
  let hi = dims - 1;
  let a = textureLoad(oilMix, clamp(c, vec2i(0), hi), 0).r;
  let b = textureLoad(oilMix, clamp(c + vec2i(1, 0), vec2i(0), hi), 0).r;
  let d = textureLoad(oilMix, clamp(c + vec2i(0, 1), vec2i(0), hi), 0).r;
  let e = textureLoad(oilMix, clamp(c + vec2i(1, 1), vec2i(0), hi), 0).r;
  return clamp(mix(mix(a, b, t.x), mix(d, e, t.x), t.y), 0.0, 1.0);
}

// A rod has no head, so its angle is known to half a turn: the shorter way round.
fn wrapAngle(a: f32) -> f32 {
  let pi = 3.14159265;
  return a - pi * round(a / pi);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(A.a.x);
  let p = vec2i(id.xy);
  if (p.x >= n || p.y >= n) { return; }

  let fnf = f32(n);
  let uv = (vec2f(p) + 0.5) / fnf;
  let h = 1.0 / fnf;
  let dt = A.a.y;
  let travel = A.a.w;

  let qC = loadQ(p, n);
  let qE = loadQ(p + vec2i(1, 0), n);
  let qW = loadQ(p - vec2i(1, 0), n);
  let qN = loadQ(p + vec2i(0, 1), n);
  let qS = loadQ(p - vec2i(0, 1), n);

  // The liquid's move over this step, in cells, and its gradient: a pure number, the turn and the stretch of the step itself.
  let toCells = travel * fnf;
  let go = clamp(loadVel(uv) * toCells, vec2f(-5.0), vec2f(5.0));
  let gx = 0.5 * toCells * (loadVel(uv + vec2f(h, 0.0)) - loadVel(uv - vec2f(h, 0.0)));
  let gy = 0.5 * toCells * (loadVel(uv + vec2f(0.0, h)) - loadVel(uv - vec2f(0.0, h)));
  let carried = sampleQ(uv - go * h, n);

  /*
    A stir or a press can turn the liquid by more than a radian between two
    steps at one cell. The turn is taken whole, as a turn (it changes no
    rod's order); the stretch is held to half a step's worth, past which an
    explicit step of it overshoots the alignment it is heading for.
  */
  let spin = gx.y - gy.x;
  let turned = vec2f(carried.x * cos(spin) - carried.y * sin(spin), carried.x * sin(spin) + carried.y * cos(spin));
  let strain = clamp(0.5 * vec2f(gx.x - gy.y, gy.x + gx.y), vec2f(-0.5), vec2f(0.5));
  let align = ${f(NEMATIC_TUMBLE_LAMBDA)} * (strain - 4.0 * qC * dot(qC, strain));

  /*
    Landau's order, with the oil in it: the rods are in the water, so where
    the column is part oil there are fewer of them, and under half they are
    too few to line up (Onsager's threshold). S settles at sqrt(1 - 2 c).
  */
  let c = loadPhi(uv) * A.b.y;
  let landau = ${f(NEMATIC_LANDAU_A)} * ((1.0 - 2.0 * c) - 4.0 * dot(qC, qC)) * qC;
  let elastic = ${f(NEMATIC_ELASTIC_K)} * (qE + qW + qN + qS - 4.0 * qC);

  // The oil's edge: rods lie along it, as they do against any wall they cannot enter.
  var anchor = vec2f(0.0);
  if (A.b.y > 0.5) {
    let g = vec2f(loadPhi(uv + vec2f(h, 0.0)) - loadPhi(uv - vec2f(h, 0.0)), loadPhi(uv + vec2f(0.0, h)) - loadPhi(uv - vec2f(0.0, h)));
    let m = length(g);
    if (m > 0.02) {
      let t = vec2f(-g.y, g.x) / m;
      let s = sqrt(max(1.0 - 2.0 * c, 0.0));
      anchor = ${f(NEMATIC_ANCHOR_W)} * min(m, 1.0) * (s * vec2f(t.x * t.x - 0.5, t.x * t.y) - qC);
    }
  }

  var q = turned + align + dt * (landau + elastic + anchor);
  // A number that is not one starts again disordered, and S is held to 1.2, past which the step above is not stable.
  let mag = length(q);
  if (!(mag < 10.0)) { q = vec2f(0.0); } else if (mag > 0.6) { q *= 0.6 / mag; }

  // The winding round the square this cell heads.
  let t00 = 0.5 * atan2(qC.y, qC.x);
  let t10 = 0.5 * atan2(qE.y, qE.x);
  let qD = loadQ(p + vec2i(1, 1), n);
  let t11 = 0.5 * atan2(qD.y, qD.x);
  let t01 = 0.5 * atan2(qN.y, qN.x);
  let wind = (wrapAngle(t10 - t00) + wrapAngle(t11 - t10) + wrapAngle(t01 - t11) + wrapAngle(t00 - t01)) / 6.2831853;

  textureStore(dst, p, vec4f(q, 2.0 * length(q), wind));
}`,

  nematicFlow: `${HEADER}
@group(0) @binding(1) var qSrc: texture_2d<f32>;
@group(0) @binding(2) var uSrc: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba16float, write>;
${LOAD_Q}
fn loadU(p: vec2i, n: i32) -> vec2f {
  return textureLoad(uSrc, clamp(p, vec2i(0), vec2i(n - 1)), 0).xy;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(A.a.x);
  let p = vec2i(id.xy);
  if (p.x >= n || p.y >= n) { return; }
  let ex = vec2i(1, 0);
  let ey = vec2i(0, 1);
  let dx = 0.5 * (loadQ(p + ex, n) - loadQ(p - ex, n));
  let dy = 0.5 * (loadQ(p + ey, n) - loadQ(p - ey, n));
  // Q is symmetric with no trace: div Q = (dx Qxx + dy Qxy, dx Qxy - dy Qxx).
  let force = -A.a.z * vec2f(dx.x + dy.y, dx.y - dy.x);
  let around = loadU(p + ex, n) + loadU(p - ex, n) + loadU(p + ey, n) + loadU(p - ey, n);
  let l2 = ${f(NEMATIC_SCREEN * NEMATIC_SCREEN)};
  textureStore(dst, p, vec4f((force + l2 * around) / (1.0 + 4.0 * l2), 0.0, 0.0));
}`,

  nematicDrive: `${HEADER}
@group(0) @binding(1) var uSrc: texture_2d<f32>;
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<${SOLVER_VEL_FORMAT}, write>;

fn loadU(p: vec2i, n: i32) -> vec2f {
  return textureLoad(uSrc, clamp(p, vec2i(0), vec2i(n - 1)), 0).xy;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(src);
  if (id.x >= size.x || id.y >= size.y) { return; }
  let n = i32(A.a.x);
  let q = (vec2f(id.xy) + 0.5) / vec2f(size) * f32(n) - 0.5;
  let c = vec2i(floor(q));
  let t = q - floor(q);
  let u = mix(mix(loadU(c, n), loadU(c + vec2i(1, 0), n), t.x), mix(loadU(c + vec2i(0, 1), n), loadU(c + vec2i(1, 1), n), t.x), t.y);
  let v = textureLoad(src, vec2i(id.xy), 0);
  textureStore(dst, vec2i(id.xy), vec4f(v.xy + u * A.b.z, v.zw));
}`,
};
