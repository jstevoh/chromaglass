/**
 * 2D Beris–Edwards Q-tensor active nematics WGSL compute kernels (PLAN 34a-18).
 *
 * State texture (`rgba32float`, NEMATIC_N × NEMATIC_N):
 *   .r = Q_xx (symmetric traceless tensor component, Q_yy = -Q_xx)
 *   .g = Q_xy (off-diagonal component; director angle θ = 0.5 * atan2(Q_xy, Q_xx))
 *   .b = S = 2 * sqrt(Q_xx² + Q_xy²) scalar nematic order parameter in [0, 1+]
 *   .a = qCharge discrete Berry-phase topological winding number (+0.5 comet, -0.5 trefoil)
 *
 * Coupled two-way visually to the live Hele-Shaw thin-gap solver:
 *   - Advected by Layer-0 `vel` + self-propelled active stress drift `−ζ ∇·Q`
 *   - Co-rotated by local vorticity `Ω` and flow-aligned by strain rate `E`
 *   - Anchored tangentially along deformable oil/water menisci read from `oilMix.r`
 */
import {
  NEMATIC_ANCHOR_W,
  NEMATIC_ELASTIC_K,
  NEMATIC_LANDAU_A,
  NEMATIC_N,
  NEMATIC_TUMBLE_LAMBDA,
} from '../../lib/nematic';

export { NEMATIC_N };

export type NematicKernel = 'nematicInit' | 'nematicStep';

const HEADER = /* wgsl */ `
struct NematicArgs {
  // a: [n, dt, activity, travel]
  a: vec4f,
  // b: [seed, hasOil, 0, 0]
  b: vec4f,
};
@group(0) @binding(0) var<uniform> A: NematicArgs;
`;

export const NEMATIC_KERNELS: Record<NematicKernel, string> = {
  /**
   * Deterministic smooth multi-mode initial Q-tensor state with balanced ±1/2
   * topological defects (zero pixel hash noise).
   */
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

  /**
   * One explicit stability-clamped Beris–Edwards Q-tensor step with semi-Lagrangian
   * advection, active self-propulsion (−ζ ∇·Q), vorticity co-rotation, strain alignment,
   * Landau–de Gennes ordering, Frank elasticity, oil-meniscus planar anchoring, and
   * plaquette topological defect winding charge detection.
   */
  nematicStep: `${HEADER}
@group(0) @binding(1) var qSrc: texture_2d<f32>;
@group(0) @binding(2) var velTex: texture_2d<f32>;
@group(0) @binding(3) var oilMix: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;

fn wrapP(p: vec2i, n: i32) -> vec2i {
  return vec2i((p.x % n + n) % n, (p.y % n + n) % n);
}

fn loadQ(p: vec2i, n: i32) -> vec2f {
  return textureLoad(qSrc, wrapP(p, n), 0).xy;
}

fn sampleQ(uv: vec2f, n: i32) -> vec2f {
  let q = fract(uv) * f32(n) - 0.5;
  let i0 = vec2i(floor(q));
  let f = fract(q);
  let a = loadQ(i0, n);
  let b = loadQ(i0 + vec2i(1, 0), n);
  let c = loadQ(i0 + vec2i(0, 1), n);
  let d = loadQ(i0 + vec2i(1, 1), n);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

fn loadVel(uv: vec2f) -> vec2f {
  let dims = textureDimensions(velTex);
  if (dims.x <= 1u || dims.y <= 1u) { return vec2f(0.0); }
  let q = clamp(uv, vec2f(0.0), vec2f(0.9999)) * vec2f(f32(dims.x - 1u), f32(dims.y - 1u));
  let p = vec2i(floor(q));
  return textureLoad(velTex, p, 0).xy;
}

fn loadPhi(uv: vec2f) -> f32 {
  let dims = textureDimensions(oilMix);
  if (dims.x <= 1u || dims.y <= 1u) { return 0.0; }
  let q = clamp(uv, vec2f(0.0), vec2f(0.9999)) * vec2f(f32(dims.x - 1u), f32(dims.y - 1u));
  return textureLoad(oilMix, vec2i(floor(q)), 0).r;
}

fn wrapAngle(a: f32) -> f32 {
  // Director angle is nematic (modulo pi), so wrap jumps into [-pi/2, pi/2].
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
  let invN = 1.0 / fnf;
  let dt = clamp(A.a.y, 0.001, 0.035);
  let zeta = A.a.z;
  let travel = A.a.w;

  let qC = loadQ(p, n);
  let qE = loadQ(p + vec2i(1, 0), n);
  let qW = loadQ(p - vec2i(1, 0), n);
  let qN = loadQ(p + vec2i(0, 1), n);
  let qS = loadQ(p - vec2i(0, 1), n);

  // Active force density f_act = −ζ ∇·Q drives +1/2 comet defects along their head vector.
  let dQxx_dx = 0.5 * (qE.x - qW.x);
  let dQxy_dy = 0.5 * (qN.y - qS.y);
  let dQxy_dx = 0.5 * (qE.y - qW.y);
  let dQxx_dy = 0.5 * (qN.x - qS.x);
  let divQ = vec2f(dQxx_dx + dQxy_dy, dQxy_dx - dQxx_dy);
  let activeVel = -zeta * divQ * 0.28;

  // Fluid velocity & its spatial gradients (vorticity Ω and traceless strain E).
  let vC = loadVel(uv);
  let vE = loadVel(uv + vec2f(invN, 0.0));
  let vW = loadVel(uv - vec2f(invN, 0.0));
  let vN = loadVel(uv + vec2f(0.0, invN));
  let vS = loadVel(uv - vec2f(0.0, invN));
  let dvx_dx = 0.5 * (vE.x - vW.x) * fnf;
  let dvx_dy = 0.5 * (vN.x - vS.x) * fnf;
  let dvy_dx = 0.5 * (vE.y - vW.y) * fnf;
  let dvy_dy = 0.5 * (vN.y - vS.y) * fnf;

  // Backtrace semi-Lagrangian advection along fluid flow + active self-propulsion.
  let stepUv = clamp(vC * travel + activeVel * dt * 1.4, vec2f(-0.04), vec2f(0.04));
  let qAdv = sampleQ(uv - stepUv, n);

  // Co-rotation by local vorticity Ω = 0.5 (∂vy/∂x − ∂vx/∂y) + subtle active bend instability.
  let omega = clamp(0.5 * (dvy_dx - dvx_dy) * 0.06, -3.5, 3.5);
  let corot = vec2f(-2.0 * omega * qC.y, 2.0 * omega * qC.x);

  // Strain-rate alignment + active spontaneous splay/bend feedback sustaining defect creation.
  let exx = clamp(0.5 * (dvx_dx - dvy_dy) * 0.05, -2.5, 2.5);
  let exy = clamp(0.5 * (dvx_dy + dvy_dx) * 0.05, -2.5, 2.5);
  let align = ${NEMATIC_TUMBLE_LAMBDA.toFixed(3)} * vec2f(exx, exy);

  // Landau–de Gennes ordering + one-constant Frank elasticity K ∇²Q.
  let q2 = dot(qC, qC);
  let landau = ${NEMATIC_LANDAU_A.toFixed(3)} * (1.0 - 4.0 * q2) * qC;
  let lapQ = qE + qW + qN + qS - 4.0 * qC;
  let elastic = ${NEMATIC_ELASTIC_K.toFixed(3)} * lapQ;

  // Active bend instability: rotates Q slightly proportional to ∇×(∇·Q) so living defects nucleate & annihilate continuously.
  let bendCurl = (dQxy_dx - dQxx_dy) - (dQxx_dx + dQxy_dy);
  let bendDrive = zeta * 0.42 * vec2f(-qC.y, qC.x) * clamp(bendCurl * 2.5, -1.2, 1.2);

  // Planar anchoring along deformable oil/water menisci read from mix.r.
  var anchor = vec2f(0.0);
  if (A.b.y > 0.5) {
    let gPhi = vec2f(
      loadPhi(uv + vec2f(invN, 0.0)) - loadPhi(uv - vec2f(invN, 0.0)),
      loadPhi(uv + vec2f(0.0, invN)) - loadPhi(uv - vec2f(0.0, invN)),
    );
    let gMag = length(gPhi);
    if (gMag > 0.02) {
      let tang = vec2f(-gPhi.y, gPhi.x) / gMag;
      let qTang = vec2f(tang.x * tang.x - 0.5, tang.x * tang.y);
      anchor = ${NEMATIC_ANCHOR_W.toFixed(3)} * clamp(gMag * 4.0, 0.0, 1.0) * (qTang - qC);
    }
  }

  var qNext = qAdv + dt * (corot + align + landau + elastic + bendDrive + anchor);
  // Enforce finite bounded Q-tensor norm |Q| <= 0.65 (order S <= 1.30).
  let mag = length(qNext);
  if (!(mag >= 0.0) || mag > 10.0) {
    qNext = vec2f(0.5, 0.0);
  } else if (mag > 0.65) {
    qNext *= 0.65 / mag;
  }
  let orderS = clamp(2.0 * length(qNext), 0.0, 1.3);

  // Exact discrete Berry-phase winding charge around the 2×2 plaquette (p, p+x, p+x+y, p+y).
  let q00 = qC;
  let q10 = qE;
  let q11 = loadQ(p + vec2i(1, 1), n);
  let q01 = qN;
  let t00 = 0.5 * atan2(q00.y, q00.x);
  let t10 = 0.5 * atan2(q10.y, q10.x);
  let t11 = 0.5 * atan2(q11.y, q11.x);
  let t01 = 0.5 * atan2(q01.y, q01.x);
  let wind = (wrapAngle(t10 - t00) + wrapAngle(t11 - t10) + wrapAngle(t01 - t11) + wrapAngle(t00 - t01)) / 6.2831853;

  textureStore(dst, p, vec4f(qNext.x, qNext.y, orderS, clamp(wind, -1.0, 1.0)));
}`,
};
