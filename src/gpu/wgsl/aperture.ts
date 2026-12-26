/**
 * Aperture PSF shaders for every specular highlight on the plate (PLAN 47d-2).
 *
 * The display pass writes specular highlight radiance (linear, unclipped) and
 * its depth `z ∈ [0, 1]` across the gap into `spec` (`rgba16float`, slot 2
 * while the lens pass runs). These four small passes apply the lens's real
 * exit pupil to that highlight buffer in linear light with zero noise, zero
 * atomics, and exact energy conservation:
 *
 *   SIDE   adds the side lamp's Fresnel wall reflection (`LENS_WGSL` used to
 *          draw it straight onto the finished picture without the lens).
 *   PREP   initialises `accum` with the un-diffracted core of in-focus
 *          highlights (plus out-of-focus energy straight through when the
 *          defocus radius is under half a pixel).
 *   STAR   three spike-pair axes perpendicular to the six iris blades, each
 *          evaluated as a 7-level 1D Gaussian cascade whose Cauchy
 *          scale-mixture weights (`lib/aperture.ts`) match `SPLAT_WGSL`'s
 *          exact chromatic Lorentzian `(r_a / π) / (t² + r_a²)` per R/G/B.
 *   DISC   defocus bokeh disc via the exact flat 3-rhombi decomposition of a
 *          regular hexagon pointing at `IRIS_TURN`; wide open (`blades < 1`)
 *          blends a second hexagon turned 30° (a solid 12-gon approximating
 *          the open circular iris with exact unit energy).
 */

import { PLATE_STRUCT } from './plateFields';
import {
  GAP_METRES,
  N_WATER,
  PLATE_METRES,
  SENSOR_METRES,
  SIDE_LAMP_RADIUS,
  WALL_FRESNEL,
  WALL_SPREAD,
  WAVELENGTH,
} from '../../lib/glint';
import { DISC_MAX_RADIUS_PX } from '../../lib/aperture';

const f = (v: number) => (Number.isInteger(v) ? `${v}.0` : `${v}`);

const VS = /* wgsl */ `
struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};
@vertex fn vs(@builtin(vertex_index) i: u32) -> VsOut {
  var p = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  let xy = p[i];
  var out: VsOut;
  // Flip Y so uv.y matches the scene/spec textures stored GL's way up (FLIP_Y = -1).
  out.pos = vec4f(xy.x, -xy.y, 0.0, 1.0);
  out.uv = xy * 0.5 + 0.5;
  return out;
}
`;

/** Focus weight helper shared by PREP, STAR (level 0) and DISC (subpass A). */
const FOCUS_FN = /* wgsl */ `
fn specFocusW(z: f32, zf: f32, stop: f32, zoom: f32, maxRes: f32) -> f32 {
  let pxPerM = 1.5 * maxRes * zoom / ${f(PLATE_METRES)};
  let m = ${f((SENSOR_METRES * 1.5) / PLATE_METRES)} * zoom;
  let s = max(0.5, stop);
  let rDef = 0.5 * abs(z - zf) * ${f(GAP_METRES)} * m / (s * (1.0 + m)) * pxPerM;
  let airyG = 1.22 * ${f(WAVELENGTH[1])} * s * (1.0 + m) / m * pxPerM;
  let core2 = 0.5 + airyG * airyG;
  return core2 / (core2 + rDef * rDef);
}
`;

/** Additive pass writing the side lamp's specular wall reflection into `spec`. */
export const APERTURE_SIDE_WGSL = /* wgsl */ `
${PLATE_STRUCT}
@group(0) @binding(0) var<uniform> U: Plate;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var aux: texture_2d<f32>;
${VS}
fn stageAt(uv: vec2f) -> vec2f {
  let maxRes = max(U.resolution.x, U.resolution.y);
  return ((uv - 0.5) * U.resolution / (maxRes * 1.5 * U.camZoom) + U.camCenter - 0.5) * ${f(PLATE_METRES)};
}
fn sideRay(stage: vec2f) -> vec4f {
  let foot = U.sideLamp.xy * U.sideLamp.z;
  let toLamp = vec3f(foot - stage, U.sideLamp.w);
  let d = length(toLamp);
  let air = toLamp / d;
  let sinW = length(air.xy) / ${f(N_WATER)};
  let dir = select(vec2f(0.0), normalize(air.xy) * sinW, sinW > 1e-5);
  let r0 = ${f(SIDE_LAMP_RADIUS)} * length(vec2f(U.sideLamp.z, U.sideLamp.w)) / d;
  return vec4f(dir, sqrt(1.0 - sinW * sinW), r0);
}
fn mirrorShare(n: vec3f, l: vec3f, lampR: f32, spread: f32) -> f32 {
  let r = vec3f(2.0 * n.z * n.xy, 2.0 * n.z * n.z - 1.0);
  let b = acos(clamp(dot(r, l), -1.0, 1.0));
  let s2 = lampR * lampR + 4.0 * spread * spread;
  return (lampR * lampR / s2) * exp(-(b * b) / (2.0 * s2));
}
@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  if (U.sideLight <= 0.0) { return vec4f(0.0); }
  let a = textureSampleLevel(aux, samp, in.uv, 0.0);
  let nxy = -(a.xy * 2.0 - 1.0);
  let n = vec3f(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy))));
  let ray = sideRay(stageAt(in.uv));
  let wall = U.sideLight * ${f(WALL_FRESNEL)} * mirrorShare(n, ray.xyz, ray.w, ${f(WALL_SPREAD)});
  // Keep depth near the upper liquid surface/meniscus where the wall catches the side lamp.
  let z = select(0.0, clamp(max(a.z, 0.85), 0.0, 1.0), wall > 1e-5);
  return vec4f(U.sideColor * wall, z);
}
`;

/** PREP: initialise `accum` with the un-diffracted core of in-focus highlights (and unblurred defocus share when `rDefocus < 0.5`). */
export const APERTURE_PREP_WGSL = /* wgsl */ `
struct PrepArgs {
  core: vec4f,      // rgb core weights, w = discPassActive (1 when rDefocus >= 0.5 else 0)
  lens: vec4f,      // x = projectorFocus, y = lensStop, z = zoom, w = maxRes
};
@group(0) @binding(0) var<uniform> A: PrepArgs;
@group(0) @binding(1) var spec: texture_2d<f32>;
${VS}
${FOCUS_FN}
@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let dims = vec2i(textureDimensions(spec));
  let p = clamp(vec2i(in.pos.xy), vec2i(0), dims - vec2i(1));
  let s = textureLoad(spec, p, 0);
  if (max(s.r, max(s.g, s.b)) <= 1e-5) { return vec4f(0.0); }
  let fw = specFocusW(s.a, A.lens.x, A.lens.y, A.lens.z, A.lens.w);
  let keep = A.core.rgb * fw + vec3f((1.0 - fw) * (1.0 - A.core.w));
  return vec4f(s.rgb * keep, 0.0);
}
`;

/** One 5-tap 1D Gaussian step along a diffraction spike axis, accumulating its weighted RGB Cauchy slice. */
export const APERTURE_STAR_STEP_WGSL = /* wgsl */ `
struct StarArgs {
  dirStep: vec4f,   // xy unit axis direction, z = tap step in px, w = incremental Gaussian sigma in px
  weight: vec4f,    // rgb Cauchy scale weight * SPIKE_PAIR_SHARE, w = 1 on level 0 (read spec with focusW) else 0
  lens: vec4f,      // x = projectorFocus, y = lensStop, z = zoom, w = maxRes
};
@group(0) @binding(0) var<uniform> A: StarArgs;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var src: texture_2d<f32>;
${VS}
${FOCUS_FN}
struct Out {
  @location(0) next: vec4f,
  @location(1) accum: vec4f,
};
@fragment fn fs(in: VsOut) -> Out {
  let dims = vec2i(textureDimensions(src));
  let fDims = vec2f(dims);
  let stepPx = A.dirStep.z;
  let inv2s2 = 0.5 / max(A.dirStep.w * A.dirStep.w, 1e-6);
  let base = in.pos.xy;
  var sum = vec3f(0.0);
  var wSum = 0.0;
  for (var k = -2; k <= 2; k++) {
    let off = f32(k) * stepPx;
    let w = exp(-(off * off) * inv2s2);
    let q = base + A.dirStep.xy * off;
    var tap = vec3f(0.0);
    if (A.weight.w > 0.5) {
      let ip = clamp(vec2i(floor(q)), vec2i(0), dims - vec2i(1));
      let s = textureLoad(src, ip, 0);
      let fw = specFocusW(s.a, A.lens.x, A.lens.y, A.lens.z, A.lens.w);
      tap = s.rgb * fw;
    } else {
      let uv = clamp(q / fDims, vec2f(0.0), vec2f(1.0));
      tap = textureSampleLevel(src, samp, uv, 0.0).rgb;
    }
    sum += tap * w;
    wSum += w;
  }
  let blurred = sum / max(wSum, 1e-6);
  return Out(vec4f(blurred, 0.0), vec4f(blurred * A.weight.rgb, 0.0));
}
`;

/** One 1D box-blur segment `[0, R]` for the 3-rhombi flat hexagon (and rotated 12-gon wide open) defocus disc. */
export const APERTURE_DISC_STEP_WGSL = /* wgsl */ `
struct DiscArgs {
  dirRad: vec4f,    // xy unit direction, z = radius R px, w = output weight (1 on subpass A, hexWeight/3 on subpass B)
  mode: vec4f,      // x = 1 on subpass A (read spec with 1 - focusW) else 0
  lens: vec4f,      // x = projectorFocus, y = lensStop, z = zoom, w = maxRes
};
@group(0) @binding(0) var<uniform> A: DiscArgs;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var src: texture_2d<f32>;
${VS}
${FOCUS_FN}
fn loadDefocus(ip: vec2i, dims: vec2i) -> vec3f {
  let s = textureLoad(src, clamp(ip, vec2i(0), dims - vec2i(1)), 0);
  if (max(s.r, max(s.g, s.b)) <= 1e-5) { return vec3f(0.0); }
  let fw = specFocusW(s.a, A.lens.x, A.lens.y, A.lens.z, A.lens.w);
  return s.rgb * (1.0 - fw);
}
fn sampleDefocus(q: vec2f, dims: vec2i) -> vec3f {
  let p = q - 0.5;
  let i0 = vec2i(floor(p));
  let fr = p - floor(p);
  let c00 = loadDefocus(i0, dims);
  let c10 = loadDefocus(i0 + vec2i(1, 0), dims);
  let c01 = loadDefocus(i0 + vec2i(0, 1), dims);
  let c11 = loadDefocus(i0 + vec2i(1, 1), dims);
  return mix(mix(c00, c10, fr.x), mix(c01, c11, fr.x), fr.y);
}
@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let dims = vec2i(textureDimensions(src));
  let fDims = vec2f(dims);
  let R = clamp(A.dirRad.z, 0.0, ${f(DISC_MAX_RADIUS_PX)});
  let n = max(1, i32(ceil(R)));
  let step = R / f32(n);
  let base = in.pos.xy;
  var sum = vec3f(0.0);
  for (var i = 0; i < n; i++) {
    let d = (f32(i) + 0.5) * step;
    let q = base - A.dirRad.xy * d;
    if (A.mode.x > 0.5) {
      sum += sampleDefocus(q, dims);
    } else {
      sum += textureSampleLevel(src, samp, clamp(q / fDims, vec2f(0.0), vec2f(1.0)), 0.0).rgb;
    }
  }
  return vec4f((sum / f32(n)) * A.dirRad.w, 0.0);
}
`;
