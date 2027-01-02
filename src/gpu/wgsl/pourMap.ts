/**
 * High-resolution pixel-accurate pour & Logo Reveal WGSL shaders (`src/gpu/wgsl/pourMap.ts`).
 *
 * Uses a 512×512 `rgba32float` Lagrangian Reference-Map `X(p, t)`:
 *   - `.xy`: material coordinate `(u, v)` inside the full-resolution `sourceTex` (up to 2048²)
 *   - `.z`:  ink coverage mask `m ∈ [0, 1]`
 *   - `.w`:  accumulated shear/age strain `s >= 0` (drives smooth handoff into physical dye)
 *
 * Because `rgba32float` is unfilterable on devices without `float32-filterable`,
 * all bilinear lookups on `refIn` / `refMap` use explicit 4-tap `textureLoad`,
 * while `sourceTex` (`rgba8unorm`) is sampled with hardware linear filtering at
 * full native resolution.
 */

export const POUR_MAP_GRID = 512;

const POUR_UNIFORM_STRUCT = /* wgsl */ `
struct PourUniforms {
  res: vec2f,          // canvas / post-target resolution
  boxMin: vec2f,       // upright plate box bottom-left (0..1)
  boxSize: vec2f,      // upright plate box width, height
  camCenter: vec2f,    // plate U.camCenter

  camZoom: f32,        // plate U.camZoom
  rotation0: f32,      // current plate U.rotation0
  pourAngle: f32,      // plate angle at the moment of pour
  disp: f32,           // velocity -> plate-UV displacement this frame

  dt: f32,             // frame seconds
  age: f32,            // seconds since pour (outside hold)
  mode: f32,           // 0 = poured image, 1 = logo reveal
  flipY: f32,          // 1 = source row 0 is top, 0 = row 0 is bottom

  kaleido: f32,        // plate U.kaleido (0 or >=2)
  kaleidoPhase: f32,   // plate U.kaleidoPhase + beat sway turn
  kaleidoZoom: f32,    // plate U.kaleidoZoom * beat breathing
  holding: f32,        // 1 while Logo Reveal is on thick hold pad

  physical: f32,       // > 0.5 when post chain carries linear light
  fade: f32,           // global envelope (1 -> 0 over long swirl)
  pad0: f32,
  pad1: f32,
};
`;

const MANUAL_BILINEAR_REF = /* wgsl */ `
fn loadRefBilinear(tex: texture_2d<f32>, uv: vec2f) -> vec4f {
  let dims = vec2f(textureDimensions(tex));
  let q = clamp(uv, vec2f(0.0), vec2f(0.99999)) * dims - 0.5;
  let i0 = vec2i(floor(q));
  let f = fract(q);
  let mx = vec2i(dims) - vec2i(1);
  let p00 = clamp(i0, vec2i(0), mx);
  let p10 = clamp(i0 + vec2i(1, 0), vec2i(0), mx);
  let p01 = clamp(i0 + vec2i(0, 1), vec2i(0), mx);
  let p11 = clamp(i0 + vec2i(1, 1), vec2i(0), mx);
  let a = textureLoad(tex, p00, 0);
  let b = textureLoad(tex, p10, 0);
  let c = textureLoad(tex, p01, 0);
  let d = textureLoad(tex, p11, 0);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

/**
 * Initialize the 512×512 Reference-Map to exact upright material coordinates
 * for the poured box at `U.pourAngle`.
 */
export const POUR_MAP_INIT_WGSL = /* wgsl */ `
${POUR_UNIFORM_STRUCT}

@group(0) @binding(0) var<uniform> U: PourUniforms;
@group(0) @binding(1) var refOut: texture_storage_2d<rgba32float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let dims = textureDimensions(refOut);
  if (gid.x >= dims.x || gid.y >= dims.y) { return; }

  let fuv = (vec2f(gid.xy) + 0.5) / vec2f(dims);
  let d = fuv - vec2f(0.5);
  let ca = cos(U.pourAngle);
  let sa = sin(U.pourAngle);
  let upright = vec2f(ca * d.x - sa * d.y, sa * d.x + ca * d.y) + vec2f(0.5);

  let suv = (upright - U.boxMin) / max(U.boxSize, vec2f(1e-4));
  let pad = vec2f(1.5) / (vec2f(dims) * max(U.boxSize, vec2f(1e-4)));
  let mx = smoothstep(-pad.x, pad.x, suv.x) * (1.0 - smoothstep(1.0 - pad.x, 1.0 + pad.x, suv.x));
  let my = smoothstep(-pad.y, pad.y, suv.y) * (1.0 - smoothstep(1.0 - pad.y, 1.0 + pad.y, suv.y));
  let mask = mx * my;

  let texUv = vec2f(suv.x, select(suv.y, 1.0 - suv.y, U.flipY > 0.5));
  // Keep texUv unclamped across the full plate so bilinear reference-map advection
  // stays C1-continuous across the logo boundary (no clamped-UV smear streaks).
  textureStore(refOut, vec2i(gid.xy), vec4f(texUv, mask, 0.0));
}
`;

/**
 * RK2 midpoint semi-Lagrangian advection of the Reference-Map along the live
 * Layer-0 fluid velocity field `velTex`, plus Jacobian stretch tracking so
 * heavily sheared ribbons fade seamlessly into the physical fluid dye.
 */
export const POUR_MAP_ADVECT_WGSL = /* wgsl */ `
${POUR_UNIFORM_STRUCT}
${MANUAL_BILINEAR_REF}

@group(0) @binding(0) var<uniform> U: PourUniforms;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var velTex: texture_2d<f32>;
@group(0) @binding(3) var refIn: texture_2d<f32>;
@group(0) @binding(4) var refOut: texture_storage_2d<rgba32float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let dims = textureDimensions(refOut);
  if (gid.x >= dims.x || gid.y >= dims.y) { return; }

  let fuv = (vec2f(gid.xy) + 0.5) / vec2f(dims);
  let holdScale = select(1.0, 0.04, U.holding > 0.5);
  let stepDisp = U.disp * holdScale;

  // RK2 midpoint backtrace in plate UV space
  let v0 = textureSampleLevel(velTex, linSamp, fuv, 0.0).rg;
  let mid = clamp(fuv - 0.5 * stepDisp * v0, vec2f(0.002), vec2f(0.998));
  let v1 = textureSampleLevel(velTex, linSamp, mid, 0.0).rg;
  let prev = clamp(fuv - stepDisp * v1, vec2f(0.002), vec2f(0.998));

  let s = loadRefBilinear(refIn, prev);

  // Measure local advection displacement & Jacobian stretch
  let eps = 1.0 / f32(dims.x);
  let rR = loadRefBilinear(refIn, clamp(prev + vec2f(eps, 0.0), vec2f(0.002), vec2f(0.998)));
  let rL = loadRefBilinear(refIn, clamp(prev - vec2f(eps, 0.0), vec2f(0.002), vec2f(0.998)));
  let rU = loadRefBilinear(refIn, clamp(prev + vec2f(0.0, eps), vec2f(0.002), vec2f(0.998)));
  let rD = loadRefBilinear(refIn, clamp(prev - vec2f(0.0, eps), vec2f(0.002), vec2f(0.998)));

  let dXdx = (rR.xy - rL.xy) * (0.5 * f32(dims.x) * U.boxSize.x);
  let dXdy = (rU.xy - rD.xy) * (0.5 * f32(dims.y) * U.boxSize.y);
  let jacStretch = max(0.0, sqrt(dot(dXdx, dXdx) + dot(dXdy, dXdy)) - 1.55);

  let speedUv = length(v1 * stepDisp);
  let strainAdd = select(
    U.dt * (0.010 + 0.095 * clamp(jacStretch, 0.0, 5.0)) + speedUv * 0.45,
    0.0,
    U.holding > 0.5,
  );
  // Keep boundary clean if backtraced past dish rim
  let edgeKeep = smoothstep(0.005, 0.025, prev.x) * (1.0 - smoothstep(0.975, 0.995, prev.x))
               * smoothstep(0.005, 0.025, prev.y) * (1.0 - smoothstep(0.975, 0.995, prev.y));

  textureStore(refOut, vec2i(gid.xy), vec4f(s.xy, s.z * edgeKeep, s.w + strainAdd));
}
`;

/**
 * Full-resolution composite pass inside `WebGPUPostChain`: maps screen pixels
 * to exact plate coordinates (`uvToFluid`), looks up the advected Reference-Map,
 * and samples `sourceTex` pixel-for-pixel at full native resolution.
 */
export const POUR_MAP_COMPOSITE_WGSL = /* wgsl */ `
${POUR_UNIFORM_STRUCT}
${MANUAL_BILINEAR_REF}

override FLIP_Y: f32 = 1.0;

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
  out.pos = vec4f(xy.x, xy.y * FLIP_Y, 0.0, 1.0);
  out.uv = xy * 0.5 + 0.5;
  return out;
}

@group(0) @binding(0) var<uniform> U: PourUniforms;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var plateTex: texture_2d<f32>;
@group(0) @binding(3) var refMap: texture_2d<f32>;
@group(0) @binding(4) var sourceTex: texture_2d<f32>;

fn kaleidoUv(uv: vec2f, aspect: f32, folds: f32, turn: f32, zoom: f32) -> vec2f {
  let p = (uv - 0.5) * vec2f(aspect, 1.0);
  let r = length(p) / max(zoom, 0.01);
  let seg = 6.28318530718 / folds;
  var a = atan2(p.y, p.x) + turn;
  a = a - seg * floor(a / seg);
  if (a > seg * 0.5) { a = seg - a; }
  return vec2f(cos(a) * r / aspect, sin(a) * r) + 0.5;
}

fn uvToFluid(uv: vec2f, c: f32, s: f32) -> vec2f {
  var p = (uv - 0.5) * U.res;
  p = vec2f(c * p.x - s * p.y, s * p.x + c * p.y);
  let scale = max(U.res.x, U.res.y) * 1.5;
  return p / (scale * max(U.camZoom, 0.01)) + U.camCenter;
}

fn srgbToLinear(c: vec3f) -> vec3f {
  return pow(max(c, vec3f(0.0)), vec3f(2.2));
}

@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let base = textureSampleLevel(plateTex, linSamp, in.uv, 0.0);
  if (U.fade <= 0.001) { return base; }

  var uv = in.uv;
  let aspect = U.res.x / max(1.0, U.res.y);
  if (U.kaleido >= 2.0) {
    uv = kaleidoUv(uv, aspect, U.kaleido, U.kaleidoPhase, U.kaleidoZoom);
  }
  let c0 = cos(-U.rotation0);
  let s0 = sin(-U.rotation0);
  let fuv = uvToFluid(uv, c0, s0);

  // Compute reference-map lookup and screen-space Jacobian in uniform control flow
  // before any per-fragment early return (required by WGSL for dpdx/dpdy).
  let rm = loadRefBilinear(refMap, fuv);
  let grad = length(dpdx(rm.xy)) + length(dpdy(rm.xy));

  if (fuv.x < 0.0 || fuv.x > 1.0 || fuv.y < 0.0 || fuv.y > 1.0) {
    return base;
  }
  if (rm.z <= 0.002) { return base; }
  if (rm.x <= 0.0 || rm.x >= 1.0 || rm.y <= 0.0 || rm.y >= 1.0) { return base; }

  // Smoothly hand off heavily stretched / aged or sub-pixel sheared filaments to the physical fluid dye.
  let aliasKeep = 1.0 - smoothstep(0.028, 0.11, grad);
  let strainKeep = 1.0 - smoothstep(0.55, 2.25, rm.w);
  let uvPad = 0.003;
  let uvKeep = smoothstep(0.0, uvPad, rm.x) * (1.0 - smoothstep(1.0 - uvPad, 1.0, rm.x))
             * smoothstep(0.0, uvPad, rm.y) * (1.0 - smoothstep(1.0 - uvPad, 1.0, rm.y));
  let weight = rm.z * uvKeep * strainKeep * aliasKeep * U.fade;
  if (weight <= 0.002) { return base; }

  let src = textureSampleLevel(sourceTex, linSamp, rm.xy, 0.0);
  let srcAlpha = src.a * weight;
  if (srcAlpha <= 0.002) { return base; }

  let baseLuma = dot(max(base.rgb, vec3f(0.0)), vec3f(0.2126, 0.7152, 0.0722));
  var inkCol = src.rgb;

  if (U.mode > 0.5) {
    // Logo Reveal mode: match logoReveal.ts optical ink split — lift dark neutral letters
    // to crisp warm off-white on dark liquid plates while preserving vivid saturated hues (e.g. red guitar).
    let hi = max(inkCol.r, max(inkCol.g, inkCol.b));
    let lo = min(inkCol.r, min(inkCol.g, inkCol.b));
    let sat = select(0.0, (hi - lo) / max(hi, 1e-4), hi > 0.08);
    let darkNeutral = (1.0 - smoothstep(0.18, 0.36, sat)) * (1.0 - smoothstep(0.18, 0.50, hi));
    let darkPlate = 1.0 - smoothstep(0.32, 0.65, baseLuma);
    inkCol = mix(inkCol, vec3f(0.96, 0.94, 0.90), darkNeutral * darkPlate);
    if (U.physical > 0.5) { inkCol = srgbToLinear(inkCol); }
    // Subtle liquid iridescence kiss so the crisp logo feels genuinely suspended on the illuminated glass
    let kiss = mix(inkCol, inkCol * (0.88 + 0.24 * clamp(base.rgb + vec3f(0.15), vec3f(0.0), vec3f(1.4))), 0.28);
    return vec4f(mix(base.rgb, kiss, clamp(srcAlpha * 0.96, 0.0, 0.96)), base.a);
  }

  // Poured Image mode: pixel-for-pixel crisp transfer integrated with gentle liquid light modulation
  if (U.physical > 0.5) { inkCol = srgbToLinear(inkCol); }
  let liquidLit = inkCol * (0.92 + 0.14 * clamp(baseLuma, 0.0, 1.2));
  let outRgb = mix(base.rgb, liquidLit, clamp(srcAlpha * 0.96, 0.0, 0.96));
  return vec4f(outRgb, base.a);
}
`;
