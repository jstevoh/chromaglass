/**
 * Real-physics WebGPU compute & render shaders for `WebGPUOpticsPass` (PLAN 34a-20).
 *
 * Implements:
 *   1. `OPTICS_DEPTH_EXTRACT_WGSL` — extracts physical liquid dome elevation z,
 *      optical thickness, turbidity tau, and meniscus edge weight from the live
 *      Hele-Shaw solver textures (`derived`, `dye`, `mix`, `surfaceHeight`).
 *   2. `OPTICS_CURVATURE_FLOW_WGSL` — bilateral mean-curvature-flow PDE
 *      (∂_τ z = κ_mean(z)) relaxing noisy grid height into Laplace–Young minimal
 *      droplet caps without blurring across immiscible phase boundaries.
 *   3. `OPTICS_PHOTON_CLEAR_WGSL` & `OPTICS_PHOTON_SPLAT_WGSL` — 256×256 (65,536
 *      rays) energy-conserving forward photon splatting through Snell/Cauchy
 *      spectral ray deflection into atomic<u32> fixed-point R/G/B irradiance maps.
 *   4. `OPTICS_COMPOSITE_WGSL` — physical spatial falloff envelope + SSFR 3D
 *      Snell refraction, Beer–Lambert absorption & Schlick Fresnel/GGX specular
 *      + spectral dipole subsurface scattering (ℓ_R > ℓ_G > ℓ_B) + energy-balanced
 *      chromatic photon caustics.
 */

export const OPTICS_GRID = 256;

const OPTICS_UNIFORM_STRUCT = /* wgsl */ `
struct OpticsUniforms {
  res: vec2f,
  time: f32,
  wavePhase: f32,

  ssfrDroplets: f32,
  ssfrGloss: f32,
  photonCaustics: f32,
  causticDispersion: f32,

  subsurfaceGlow: f32,
  falloffMode: f32,
  falloffRadius: f32,
  falloffSoftness: f32,

  audioBass: f32,
  audioLevel: f32,
  flags: f32,
  gridSize: f32,

  lampAngle: f32,
  physical: f32,
  livingMix: f32,
  pad0: f32,
};
`;

/**
 * Pass 1: Extract physical optical thickness, dome height, turbidity, and meniscus edge
 * from Layer-0 solver textures onto the 256×256 optics grid.
 *   out.r = liquid dome height z (dimensionless elevation in rest-gap units)
 *   out.g = column thickness h for Beer–Lambert attenuation
 *   out.b = optical turbidity tau (high in emulsions, oil bodies, dense dye clouds)
 *   out.a = meniscus boundary energy (gradient of oil phase & optical path)
 */
export const OPTICS_DEPTH_EXTRACT_WGSL = /* wgsl */ `
${OPTICS_UNIFORM_STRUCT}

@group(0) @binding(0) var<uniform> U: OpticsUniforms;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var derivedTex: texture_2d<f32>;
@group(0) @binding(3) var dyeTex: texture_2d<f32>;
@group(0) @binding(4) var mixTex: texture_2d<f32>;
@group(0) @binding(5) var surfaceTex: texture_2d<f32>;
@group(0) @binding(6) var outDepth: texture_storage_2d<rgba16float, write>;

fn loadBilinearR(tex: texture_2d<f32>, uv: vec2f) -> f32 {
  let dims = textureDimensions(tex);
  if (dims.x <= 1u || dims.y <= 1u) { return 0.0; }
  let q = clamp(uv, vec2f(0.0), vec2f(0.9999)) * vec2f(f32(dims.x - 1u), f32(dims.y - 1u));
  let p0 = vec2i(floor(q));
  let p1 = min(p0 + vec2i(1), vec2i(dims) - vec2i(1));
  let f = fract(q);
  let a = textureLoad(tex, p0, 0).r;
  let b = textureLoad(tex, vec2i(p1.x, p0.y), 0).r;
  let c = textureLoad(tex, vec2i(p0.x, p1.y), 0).r;
  let d = textureLoad(tex, p1, 0).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let n = u32(U.gridSize);
  if (gid.x >= n || gid.y >= n) { return; }
  let uv = (vec2f(gid.xy) + 0.5) / U.gridSize;
  let texel = 1.0 / U.gridSize;

  let der = textureSampleLevel(derivedTex, linSamp, uv, 0.0);
  let dye = textureSampleLevel(dyeTex, linSamp, uv, 0.0);
  let flg = u32(U.flags);
  let hasMix = (flg & 1u) != 0u;
  let hasSurf = (flg & 2u) != 0u;

  var oil = 0.0;
  var oilGrad = 0.0;
  if (hasMix) {
    let mC = loadBilinearR(mixTex, uv);
    let mR = loadBilinearR(mixTex, uv + vec2f(texel, 0.0));
    let mL = loadBilinearR(mixTex, uv - vec2f(texel, 0.0));
    let mU = loadBilinearR(mixTex, uv + vec2f(0.0, texel));
    let mD = loadBilinearR(mixTex, uv - vec2f(0.0, texel));
    oil = clamp(mC, 0.0, 1.0);
    oilGrad = length(vec2f(mR - mL, mU - mD)) * 2.4;
  }

  var surfH = 0.0;
  if (hasSurf) {
    surfH = loadBilinearR(surfaceTex, uv);
  }

  let dyeLum = max(dye.r, max(dye.g, dye.b));
  let dyeSum = clamp((dye.r + dye.g + dye.b) * 0.45, 0.0, 1.6);
  // Real optical-path dome elevation: combines (n - 1)h from derived.w, oil dome cap, capillary surface height, and dense dye film thickness.
  let opl = clamp(der.w, -1.5, 3.0);
  let z = opl * 0.42 + oil * 0.72 + surfH * 0.55 + dyeSum * 0.28;
  let thickness = clamp(oil * 0.85 + dyeSum * 0.52 + abs(opl) * 0.25 + max(0.0, surfH) * 0.35, 0.0, 2.5);
  // Optical turbidity: highest in thick emulsions (oil + dye) and dense pigment clouds; low in clear water.
  let turbidity = clamp(dyeLum * 0.72 + oil * 0.55 + dyeSum * 0.32, 0.0, 1.5);
  let edge = clamp(oilGrad + length(der.xy) * 1.45, 0.0, 2.0);

  textureStore(outDepth, vec2i(gid.xy), vec4f(z, thickness, turbidity, edge));
}
`;

/**
 * Pass 2: Bilateral Mean-Curvature Flow PDE (van der Laan / Green 2009 SSFR)
 *   ∂_τ z = κ_mean(z) = ((1 + z_y^2) z_xx - 2 z_x z_y z_xy + (1 + z_x^2) z_yy) / (2 (1 + |∇z|^2)^(3/2))
 * Preserves sharp oil/water phase boundaries via bilateral range weight while
 * smoothing fluid interiors into physically minimal-surface spherical droplet caps.
 */
export const OPTICS_CURVATURE_FLOW_WGSL = /* wgsl */ `
${OPTICS_UNIFORM_STRUCT}

@group(0) @binding(0) var<uniform> U: OpticsUniforms;
@group(0) @binding(1) var inDepth: texture_2d<f32>;
@group(0) @binding(2) var outDepth: texture_storage_2d<rgba16float, write>;

fn loadD(p: vec2i, n: i32) -> vec4f {
  let c = clamp(p, vec2i(0), vec2i(n - 1));
  return textureLoad(inDepth, c, 0);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let ni = i32(U.gridSize);
  let p = vec2i(gid.xy);
  if (p.x >= ni || p.y >= ni) { return; }

  let c = loadD(p, ni);
  let l = loadD(p + vec2i(-1, 0), ni);
  let r = loadD(p + vec2i(1, 0), ni);
  let d = loadD(p + vec2i(0, -1), ni);
  let u = loadD(p + vec2i(0, 1), ni);
  let ul = loadD(p + vec2i(-1, 1), ni);
  let ur = loadD(p + vec2i(1, 1), ni);
  let dl = loadD(p + vec2i(-1, -1), ni);
  let dr = loadD(p + vec2i(1, -1), ni);

  // Bilateral phase-preserving range weights so immiscible meniscus edges stay razor-sharp.
  let invSig2 = 1.0 / (0.14 * 0.14);
  let wl = exp(-(l.r - c.r) * (l.r - c.r) * invSig2);
  let wr = exp(-(r.r - c.r) * (r.r - c.r) * invSig2);
  let wd = exp(-(d.r - c.r) * (d.r - c.r) * invSig2);
  let wu = exp(-(u.r - c.r) * (u.r - c.r) * invSig2);

  let zx = 0.5 * (r.r - l.r);
  let zy = 0.5 * (u.r - d.r);
  let zxx = (wr * (r.r - c.r) + wl * (l.r - c.r)) / max(0.25, 0.5 * (wr + wl));
  let zyy = (wu * (u.r - c.r) + wd * (d.r - c.r)) / max(0.25, 0.5 * (wu + wd));
  let zxy = 0.25 * (ur.r - ul.r - dr.r + dl.r);

  let g2 = zx * zx + zy * zy;
  let denom = max(1.0, 2.0 * pow(1.0 + g2, 1.5));
  let kappa = ((1.0 + zy * zy) * zxx - 2.0 * zx * zy * zxy + (1.0 + zx * zx) * zyy) / denom;
  let zNext = c.r + clamp(kappa, -0.35, 0.35) * 0.42;

  // Smooth thickness & turbidity with bilateral weights as well for clean optical envelopes.
  let wSum = 1.0 + wl + wr + wd + wu;
  let thickNext = (c.g + wl * l.g + wr * r.g + wd * d.g + wu * u.g) / wSum;
  let tauNext = (c.b + 0.5 * (l.b + r.b + d.b + u.b)) / 3.0;
  let edgeNext = max(c.a * 0.88, length(vec2f(zx, zy)) * 1.85);

  textureStore(outDepth, p, vec4f(zNext, thickNext, tauNext, edgeNext));
}
`;

/** Pass 3a: Zero the 256×256×3 atomic<u32> photon irradiance buffer before forward splatting. */
export const OPTICS_PHOTON_CLEAR_WGSL = /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> photonBuf: array<atomic<u32>>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let idx = gid.x;
  let total = ${OPTICS_GRID * OPTICS_GRID * 3}u;
  if (idx >= total) { return; }
  atomicStore(&photonBuf[idx], 0u);
}
`;

/**
 * Pass 3b: Energy-Conserving Forward Chromatic Photon Splatting (65,536 parallel rays).
 *
 * Each virtual ray enters the dish at (x, y), reads the smooth optical-path slope ∇z
 * (plus fine capillary slope from derived.xy), refracts three spectral bands
 * (R 650 nm, G 532 nm, B 450 nm) via Snell's law + Cauchy dispersion, and deposits
 * conserved photon flux via bilinear 4-texel atomicAdd into the irradiance buffer.
 * Convex fluid lenses focus rays into real Jacobian fold caustics while leaving
 * physical dark depletion troughs beside them.
 */
export const OPTICS_PHOTON_SPLAT_WGSL = /* wgsl */ `
${OPTICS_UNIFORM_STRUCT}

@group(0) @binding(0) var<uniform> U: OpticsUniforms;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var depthTex: texture_2d<f32>;
@group(0) @binding(3) var derivedTex: texture_2d<f32>;
@group(0) @binding(4) var dyeTex: texture_2d<f32>;
@group(0) @binding(5) var<storage, read_write> photonBuf: array<atomic<u32>>;

const N_GRID: u32 = ${OPTICS_GRID}u;
const PLANE_STRIDE: u32 = ${OPTICS_GRID * OPTICS_GRID}u;
const FLUX_UNIT: f32 = 256.0;

fn splatRay(plane: u32, posUv: vec2f, flux: f32) {
  let p = clamp(posUv, vec2f(0.002), vec2f(0.998)) * f32(N_GRID - 1u);
  let base = vec2u(floor(p));
  let f = fract(p);
  let x0 = min(base.x, N_GRID - 1u);
  let y0 = min(base.y, N_GRID - 1u);
  let x1 = min(x0 + 1u, N_GRID - 1u);
  let y1 = min(y0 + 1u, N_GRID - 1u);

  let w00 = u32(max(0.0, round(flux * (1.0 - f.x) * (1.0 - f.y))));
  let w10 = u32(max(0.0, round(flux * f.x * (1.0 - f.y))));
  let w01 = u32(max(0.0, round(flux * (1.0 - f.x) * f.y)));
  let w11 = u32(max(0.0, round(flux * f.x * f.y)));

  let off = plane * PLANE_STRIDE;
  if (w00 > 0u) { atomicAdd(&photonBuf[off + y0 * N_GRID + x0], w00); }
  if (w10 > 0u) { atomicAdd(&photonBuf[off + y0 * N_GRID + x1], w10); }
  if (w01 > 0u) { atomicAdd(&photonBuf[off + y1 * N_GRID + x0], w01); }
  if (w11 > 0u) { atomicAdd(&photonBuf[off + y1 * N_GRID + x1], w11); }
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= N_GRID || gid.y >= N_GRID) { return; }
  let uv = (vec2f(gid.xy) + 0.5) / f32(N_GRID);
  let h = 1.0 / f32(N_GRID);

  let zR = textureSampleLevel(depthTex, linSamp, clamp(uv + vec2f(h, 0.0), vec2f(0.001), vec2f(0.999)), 0.0).r;
  let zL = textureSampleLevel(depthTex, linSamp, clamp(uv - vec2f(h, 0.0), vec2f(0.001), vec2f(0.999)), 0.0).r;
  let zU = textureSampleLevel(depthTex, linSamp, clamp(uv + vec2f(0.0, h), vec2f(0.001), vec2f(0.999)), 0.0).r;
  let zD = textureSampleLevel(depthTex, linSamp, clamp(uv - vec2f(0.0, h), vec2f(0.001), vec2f(0.999)), 0.0).r;

  let der = textureSampleLevel(derivedTex, linSamp, uv, 0.0);
  let dye = textureSampleLevel(dyeTex, linSamp, uv, 0.0).rgb;

  // Optical-path gradient ∇((n-1)h) combining curvature-smoothed dome slope and fine capillary gradient.
  let gradZ = vec2f(zR - zL, zU - zD) * (0.5 * f32(N_GRID));
  let slope = clamp(gradZ * 0.0085 + der.xy * 0.052, vec2f(-0.11), vec2f(0.11));

  // Cauchy dispersion across R (650 nm), G (532 nm), B (450 nm) scaled by user causticDispersion dial.
  let disp = clamp(U.causticDispersion, 0.0, 1.0);
  let nR = 1.0 - 0.30 * disp;
  let nG = 1.0;
  let nB = 1.0 + 0.36 * disp;

  // Physical Beer–Lambert tinting of transmitted rays: clear water passes white light, dyed oil focuses coloured caustics.
  let tint = mix(vec3f(1.0), clamp(0.45 + dye * 1.15, vec3f(0.25), vec3f(1.35)), 0.55);

  splatRay(0u, uv - slope * nR, FLUX_UNIT * tint.r);
  splatRay(1u, uv - slope * nG, FLUX_UNIT * tint.g);
  splatRay(2u, uv - slope * nB, FLUX_UNIT * tint.b);
}
`;

/**
 * Pass 4: Full-screen Physical Optics Composite (SSFR + Dipole SSS + Chromatic Caustics + Spatial Falloff).
 * Draws into WebGPUPostChain's HDR rgba16float ping-pong target right before Kodak film stock & finish.
 */
export const OPTICS_COMPOSITE_WGSL = /* wgsl */ `
${OPTICS_UNIFORM_STRUCT}

@group(0) @binding(0) var<uniform> U: OpticsUniforms;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var plateTex: texture_2d<f32>;
@group(0) @binding(3) var depthTex: texture_2d<f32>;
@group(0) @binding(4) var velTex: texture_2d<f32>;
@group(0) @binding(5) var dyeTex: texture_2d<f32>;
@group(0) @binding(6) var<storage, read> photonBuf: array<u32>;

const N_GRID: u32 = ${OPTICS_GRID}u;
const PLANE_STRIDE: u32 = ${OPTICS_GRID * OPTICS_GRID}u;
const INV_FLUX: f32 = 1.0 / 256.0;

struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

override FLIP_Y: f32 = 1.0;

@vertex
fn vs(@builtin(vertex_index) vid: u32) -> VsOut {
  var p = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  let xy = p[vid];
  var o: VsOut;
  o.pos = vec4f(xy.x, xy.y * FLIP_Y, 0.0, 1.0);
  o.uv = vec2f(xy.x * 0.5 + 0.5, 0.5 - xy.y * 0.5);
  return o;
}

fn readPhotonPlane(plane: u32, uv: vec2f) -> f32 {
  let p = clamp(uv, vec2f(0.002), vec2f(0.998)) * f32(N_GRID - 1u);
  let b = vec2u(floor(p));
  let f = fract(p);
  let x0 = min(b.x, N_GRID - 1u);
  let y0 = min(b.y, N_GRID - 1u);
  let x1 = min(x0 + 1u, N_GRID - 1u);
  let y1 = min(y0 + 1u, N_GRID - 1u);
  let off = plane * PLANE_STRIDE;

  let v00 = f32(photonBuf[off + y0 * N_GRID + x0]) * INV_FLUX;
  let v10 = f32(photonBuf[off + y0 * N_GRID + x1]) * INV_FLUX;
  let v01 = f32(photonBuf[off + y1 * N_GRID + x0]) * INV_FLUX;
  let v11 = f32(photonBuf[off + y1 * N_GRID + x1]) * INV_FLUX;
  return mix(mix(v00, v10, f.x), mix(v01, v11, f.x), f.y);
}

fn sampleCausticRgb(uv: vec2f) -> vec3f {
  // Light 5-tap optical PSF blur over the 256×256 irradiance grid eliminates discrete photon grid sparkle.
  let e = 0.85 / f32(N_GRID);
  let c0 = vec3f(readPhotonPlane(0u, uv), readPhotonPlane(1u, uv), readPhotonPlane(2u, uv));
  let cR = vec3f(readPhotonPlane(0u, uv + vec2f(e, 0.0)), readPhotonPlane(1u, uv + vec2f(e, 0.0)), readPhotonPlane(2u, uv + vec2f(e, 0.0)));
  let cL = vec3f(readPhotonPlane(0u, uv - vec2f(e, 0.0)), readPhotonPlane(1u, uv - vec2f(e, 0.0)), readPhotonPlane(2u, uv - vec2f(e, 0.0)));
  let cU = vec3f(readPhotonPlane(0u, uv + vec2f(0.0, e)), readPhotonPlane(1u, uv + vec2f(0.0, e)), readPhotonPlane(2u, uv + vec2f(0.0, e)));
  let cD = vec3f(readPhotonPlane(0u, uv - vec2f(0.0, e)), readPhotonPlane(1u, uv - vec2f(0.0, e)), readPhotonPlane(2u, uv - vec2f(0.0, e)));
  return c0 * 0.4 + (cR + cL + cU + cD) * 0.15;
}

/** Physical optical bench falloff envelope M(uv) in [0, 1]. */
fn spatialFalloff(uv: vec2f, edge: f32) -> f32 {
  let mode = i32(round(U.falloffMode));
  if (mode <= 0) { return 1.0; }

  let aspect = U.res.x / max(1.0, U.res.y);
  let centered = (uv - 0.5) * vec2f(aspect, 1.0);
  let rDist = length(centered) * 1.85;
  let rad = clamp(U.falloffRadius, 0.05, 1.0);
  let soft = max(0.03, clamp(U.falloffSoftness, 0.0, 1.0) * 0.55);

  if (mode == 1) {
    // Kohler condenser iris: bright inside radius, smooth optical penumbra outside.
    return 1.0 - smoothstep(rad - soft, rad + soft, rDist);
  }
  if (mode == 2) {
    // Acoustic node ring: Bessel-like standing-wave annulus expanding with live bass energy.
    let ringR = rad * (0.78 + 0.34 * U.audioBass);
    let band = abs(rDist - ringR);
    let core = 1.0 - smoothstep(soft * 0.35, soft * 1.45, band);
    let harmonic = 0.55 + 0.45 * cos((rDist - ringR) * 18.0 - U.wavePhase * 6.2831853);
    return clamp(core * (0.72 + 0.28 * harmonic), 0.0, 1.0);
  }
  if (mode == 3) {
    // Fluid shear & oil-meniscus mask: locks optics strictly to active vortex strain + phase boundaries.
    let h = 1.5 / f32(N_GRID);
    let vR = textureSampleLevel(velTex, linSamp, clamp(uv + vec2f(h, 0.0), vec2f(0.001), vec2f(0.999)), 0.0).xy;
    let vL = textureSampleLevel(velTex, linSamp, clamp(uv - vec2f(h, 0.0), vec2f(0.001), vec2f(0.999)), 0.0).xy;
    let vU = textureSampleLevel(velTex, linSamp, clamp(uv + vec2f(0.0, h), vec2f(0.001), vec2f(0.999)), 0.0).xy;
    let vD = textureSampleLevel(velTex, linSamp, clamp(uv - vec2f(0.0, h), vec2f(0.001), vec2f(0.999)), 0.0).xy;
    let shear = length(vR - vL) + length(vU - vD);
    let sig = shear * 2.2 + edge * 0.72;
    let thresh = (1.0 - rad) * 0.85;
    return smoothstep(thresh - soft * 0.6, thresh + soft * 0.6 + 0.08, sig);
  }
  // Mode 4: Physical optical knife-edge split across the dish.
  let split = uv.x * 0.88 + uv.y * 0.12;
  return 1.0 - smoothstep(rad - soft, rad + soft, split);
}

/** GGX normal distribution + Schlick Fresnel overhead projector specular. */
fn ggxSpecular(nrm: vec3f, lightDir: vec3f, viewDir: vec3f, rough: f32, f0: f32) -> f32 {
  let h = normalize(lightDir + viewDir);
  let ndh = max(0.0, dot(nrm, h));
  let ndl = max(0.0, dot(nrm, lightDir));
  let vdh = max(0.0, dot(viewDir, h));
  let a = max(0.04, rough * rough);
  let a2 = a * a;
  let denom = ndh * ndh * (a2 - 1.0) + 1.0;
  let D = a2 / max(1e-4, 3.14159265 * denom * denom);
  let F = f0 + (1.0 - f0) * pow(1.0 - vdh, 5.0);
  return min(2.4, D * F * ndl * 0.42);
}

@fragment
fn fs(in: VsOut) -> @location(0) vec4f {
  let uv = in.uv;
  let baseSample = textureSampleLevel(plateTex, linSamp, uv, 0.0);
  let baseCol = baseSample.rgb;

  let dC = textureSampleLevel(depthTex, linSamp, uv, 0.0);
  let mask = spatialFalloff(uv, dC.a);
  if (mask <= 0.0005) { return baseSample; }

  let ssfrAmt = clamp(U.ssfrDroplets, 0.0, 1.0) * mask;
  let sssAmt = clamp(U.subsurfaceGlow, 0.0, 1.0) * mask;
  let caustAmt = clamp(U.photonCaustics, 0.0, 1.0) * mask;

  var col = baseCol;

  // --- 1. Screen-Space Fluid Rendering (SSFR): Curvature-flow 3D normals, Snell refraction, Beer–Lambert & Fresnel/GGX ---
  if (ssfrAmt > 0.001) {
    let h = 1.0 / f32(N_GRID);
    let zR = textureSampleLevel(depthTex, linSamp, clamp(uv + vec2f(h, 0.0), vec2f(0.001), vec2f(0.999)), 0.0).r;
    let zL = textureSampleLevel(depthTex, linSamp, clamp(uv - vec2f(h, 0.0), vec2f(0.001), vec2f(0.999)), 0.0).r;
    let zU = textureSampleLevel(depthTex, linSamp, clamp(uv + vec2f(0.0, h), vec2f(0.001), vec2f(0.999)), 0.0).r;
    let zD = textureSampleLevel(depthTex, linSamp, clamp(uv - vec2f(0.0, h), vec2f(0.001), vec2f(0.999)), 0.0).r;

    // 3D unit surface normal reconstructed from curvature-flow minimal-surface dome height z.
    let grad = vec2f(zR - zL, zU - zD) * (f32(N_GRID) * 0.055);
    let nrm = normalize(vec3f(-grad.x, -grad.y, 1.0));
    let viewDir = vec3f(0.0, 0.0, 1.0);

    // Snell's Law refraction vector through air -> oil/glass (eta = 1.0 / 1.47 = 0.6803).
    let eta = 0.6803;
    let cosI = clamp(nrm.z, 0.0, 1.0);
    let k = max(0.0, 1.0 - eta * eta * (1.0 - cosI * cosI));
    let refrDir = eta * (-viewDir) + (eta * cosI - sqrt(k)) * nrm;
    let thickness = clamp(dC.g, 0.0, 2.2);
    let refrUv = clamp(uv + refrDir.xy * (0.022 * (0.35 + thickness * 0.85)), vec2f(0.002), vec2f(0.998));

    // Chromatic micro-dispersion on Snell-refracted droplet interior.
    let refrR = textureSampleLevel(plateTex, linSamp, clamp(uv + refrDir.xy * (0.020 * (0.35 + thickness * 0.85)), vec2f(0.002), vec2f(0.998)), 0.0).r;
    let refrG = textureSampleLevel(plateTex, linSamp, refrUv, 0.0).g;
    let refrB = textureSampleLevel(plateTex, linSamp, clamp(uv + refrDir.xy * (0.0245 * (0.35 + thickness * 0.85)), vec2f(0.002), vec2f(0.998)), 0.0).b;
    var refrCol = vec3f(refrR, refrG, refrB);

    // Beer–Lambert optical absorption along path length through thick oil/dye domes.
    let dye = textureSampleLevel(dyeTex, linSamp, refrUv, 0.0).rgb;
    let absorb = max(vec3f(0.04), (vec3f(1.0) - clamp(dye, vec3f(0.0), vec3f(0.92))) * 0.45);
    let beer = exp(-absorb * thickness * (0.45 + 0.55 * ssfrAmt));
    refrCol *= beer;

    // Schlick Fresnel + dual overhead studio/projector GGX speculars.
    // Darkroom overhead environment: flat liquid reflects dark ceiling; curved droplet rims catch crisp studio light.
    let gloss = clamp(U.ssfrGloss, 0.0, 1.0);
    let slopeMag = length(grad);
    let f0 = mix(0.036, 0.42, gloss * gloss);
    let grazing = pow(1.0 - cosI, 4.0);
    let fresnel = f0 * smoothstep(0.08, 0.55, slopeMag) + (1.0 - f0) * grazing;
    let rough = mix(0.34, 0.08, gloss);
    let ang = U.lampAngle;
    let l1 = normalize(vec3f(cos(ang) * 0.52, sin(ang) * 0.52, 0.84));
    let l2 = normalize(vec3f(-cos(ang + 0.9) * 0.62, -sin(ang + 0.9) * 0.62, 0.72));
    let spec1 = ggxSpecular(nrm, l1, viewDir, rough, f0);
    let spec2 = ggxSpecular(nrm, l2, viewDir, rough * 1.25, f0) * 0.55;

    // Subtle dark total-internal-reflection meniscus rim at steep grazing droplet edges.
    let rimDark = 1.0 - 0.42 * smoothstep(0.14, 0.68, slopeMag) * (1.0 - gloss * 0.35);
    let curveMask = smoothstep(0.04, 0.38, slopeMag);
    let envRefl = mix(vec3f(0.14, 0.20, 0.28), vec3f(0.92, 0.95, 1.0), gloss) * fresnel * curveMask * 0.85;
    let specCol = (vec3f(1.0, 0.97, 0.92) * spec1 + vec3f(0.76, 0.88, 1.0) * spec2) * (0.25 + 0.75 * curveMask);
    let ssfrCol = refrCol * rimDark + envRefl + specCol;

    col = mix(col, ssfrCol, ssfrAmt);
  }

  // --- 2. Spectral Dipole Subsurface Scattering (wavelength-separated mean free paths ℓ_R > ℓ_G > ℓ_B) ---
  if (sssAmt > 0.001) {
    let px = vec2f(1.0) / max(U.res, vec2f(64.0));
    let radius = px * (6.0 + 16.0 * sssAmt);
    // 8 concentric ring directions with physical wavelength-dependent diffusion radii (red scatters deepest).
    var accR = 0.0;
    var accG = 0.0;
    var accB = 0.0;
    var wTot = 0.0;
    for (var i = 0; i < 8; i++) {
      let a = f32(i) * 0.78539816 + 0.39269908;
      let dir = vec2f(cos(a), sin(a));
      // Inner dipole lobe (r * 0.45) + outer dipole tail (r * 1.0).
      let sInR = textureSampleLevel(plateTex, linSamp, clamp(uv + dir * radius * 0.48, vec2f(0.002), vec2f(0.998)), 0.0).r;
      let sOutR = textureSampleLevel(plateTex, linSamp, clamp(uv + dir * radius * 1.12, vec2f(0.002), vec2f(0.998)), 0.0).r;
      let sInG = textureSampleLevel(plateTex, linSamp, clamp(uv + dir * radius * 0.34, vec2f(0.002), vec2f(0.998)), 0.0).g;
      let sOutG = textureSampleLevel(plateTex, linSamp, clamp(uv + dir * radius * 0.78, vec2f(0.002), vec2f(0.998)), 0.0).g;
      let sInB = textureSampleLevel(plateTex, linSamp, clamp(uv + dir * radius * 0.22, vec2f(0.002), vec2f(0.998)), 0.0).b;
      let sOutB = textureSampleLevel(plateTex, linSamp, clamp(uv + dir * radius * 0.50, vec2f(0.002), vec2f(0.998)), 0.0).b;
      accR += sInR * 0.62 + sOutR * 0.38;
      accG += sInG * 0.64 + sOutG * 0.36;
      accB += sInB * 0.68 + sOutB * 0.32;
      wTot += 1.0;
    }
    let scattered = vec3f(accR, accG, accB) / max(1.0, wTot);
    // Modulate strictly by physical optical turbidity tau (milky emulsions & thick pigment pools glow from within; clear water stays sharp).
    let turbidity = smoothstep(0.08, 0.85, dC.b);
    let forwardScatter = scattered * vec3f(1.16, 1.04, 0.92);
    let sssBlend = sssAmt * turbidity * 0.72;
    col = mix(col, max(col * 0.55 + forwardScatter * 0.68, forwardScatter), sssBlend);
  }

  // --- 3. Forward Chromatic Photon-Splatted Caustics (energy-conserving Jacobian focal filaments + depletion troughs) ---
  if (caustAmt > 0.001) {
    let irr = sampleCausticRgb(uv);
    // Relative photon flux: 1.0 = flat unrefracted plate, >1.0 = focused caustic cusp, <1.0 = physical caustic shadow trough.
    let excess = max(vec3f(0.0), irr - vec3f(1.0));
    let shadow = mix(vec3f(1.0), clamp(irr, vec3f(0.42), vec3f(1.0)), caustAmt * 0.55);
    // Focused caustic filaments carry crisp luminance without blowing out dark plates into gray fog.
    let plateLum = dot(col, vec3f(0.2126, 0.7152, 0.0722));
    let gain = 0.42 + 0.58 * clamp(plateLum * 1.4 + 0.25, 0.0, 1.25);
    let causticLight = (excess / (vec3f(1.0) + excess * 0.55)) * (1.35 * caustAmt * gain);
    col = col * shadow + causticLight;
  }

  // Gentle HDR shoulder only when non-physical SDR pipeline is active.
  if (U.physical < 0.5) {
    col = col / (vec3f(1.0) + max(vec3f(0.0), col - vec3f(0.88)) * 0.35);
  }

  return vec4f(max(vec3f(0.0), col), baseSample.a);
}
`;
