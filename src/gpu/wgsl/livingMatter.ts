/**
 * Real-physics WebGPU compute & render shaders for `WebGPULivingMatterPass` (PLAN 34a-21).
 *
 * Implements three persistent GPU multi-agent / particle physical solvers coupled to live
 * Layer-0 Hele-Shaw velocity (`velTex`), dye (`dyeTex`), derived (`derivedTex`), and
 * immiscible oil phase (`mixTex`, read via `textureLoad` bilinear helper):
 *   1. 65,536 Lagrangian RK2 particle tracers + Jeffery-orbit shear-aligned mica glint.
 *   2. 32,768 Physarum polycephalum 3-sensor chemotaxis agents (Jones 2010) + 3×3 PDE trail.
 *   3. 32,768 Witten–Sander Diffusion-Limited Aggregation (DLA) crystal walkers + shear fracture.
 */

export const LIVING_GRID = 256;
export const TRACER_COUNT = 65536;
export const PHYSARUM_COUNT = 32768;
export const DLA_COUNT = 32768;

const LIVING_UNIFORM_STRUCT = /* wgsl */ `
struct LivingUniforms {
  res: vec2f,
  time: f32,
  dt: f32,

  particleTracers: f32,
  tracerShimmer: f32,
  physarum: f32,
  physarumSense: f32,

  dlaGrowth: f32,
  dlaBranching: f32,
  audioBass: f32,
  audioLevel: f32,

  falloffMode: f32,
  falloffRadius: f32,
  falloffSoftness: f32,
  flags: f32,

  frame: f32,
  gridSize: f32,
  lampAngle: f32,
  physical: f32,
};
`;

const HASH_HELPERS = /* wgsl */ `
fn hash11(p: u32) -> f32 {
  var x = p * 747796405u + 2891336453u;
  x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u;
  x = (x >> 22u) ^ x;
  return f32(x & 0x00ffffffu) / 16777216.0;
}

fn hash21(p: u32) -> vec2f {
  return vec2f(hash11(p * 2u + 17u), hash11(p * 2u + 1013904223u));
}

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
`;

/**
 * Initialization kernel: seeds 65,536 tracers, 32,768 Physarum agents, and 32,768 DLA walkers
 * on stratified quasi-random disk distributions inside the circular dish (r <= 0.47).
 */
export const LIVING_INIT_WGSL = /* wgsl */ `
${LIVING_UNIFORM_STRUCT}
${HASH_HELPERS}

@group(0) @binding(0) var<uniform> U: LivingUniforms;
@group(0) @binding(1) var<storage, read_write> tracers: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> physarum: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> dlaWalkers: array<vec4f>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let idx = gid.x;
  let golden = 2.39996323;

  if (idx < ${TRACER_COUNT}u) {
    let fi = f32(idx) + 0.5;
    let r = 0.475 * sqrt(fi / f32(${TRACER_COUNT}u));
    let th = fi * golden;
    let j = (hash21(idx + 11u) - 0.5) * 0.008;
    let pos = vec2f(0.5) + vec2f(cos(th), sin(th)) * r + j;
    let orient = hash11(idx + 733u) * 6.2831853;
    let age = hash11(idx + 1907u);
    tracers[idx] = vec4f(clamp(pos, vec2f(0.02), vec2f(0.98)), orient, age);
  }

  if (idx < ${PHYSARUM_COUNT}u) {
    let fi = f32(idx) + 0.5;
    let r = 0.45 * sqrt(fi / f32(${PHYSARUM_COUNT}u));
    let th = fi * golden + 1.1;
    let pos = vec2f(0.5) + vec2f(cos(th), sin(th)) * r;
    // Uniform random headings across the dish let Jones (2010) chemotaxis self-organize
    // into a dish-wide anastomosing vascular web instead of collapsing to a single center ring.
    let heading = hash11(idx + 4099u) * 6.2831853;
    let phase = hash11(idx + 8191u);
    physarum[idx] = vec4f(pos, heading, phase);
  }

  if (idx < ${DLA_COUNT}u) {
    let h = hash21(idx + 131071u);
    let r = 0.20 + 0.26 * sqrt(h.x);
    let th = h.y * 6.2831853;
    let pos = vec2f(0.5) + vec2f(cos(th), sin(th)) * r;
    dlaWalkers[idx] = vec4f(pos, hash11(idx + 262147u), 1.0);
  }
}
`;

/** Clear atomic splat buffer (used for tracers, Physarum, and DLA deposit planes). */
export const LIVING_CLEAR_BUF_WGSL = /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> buf: array<u32>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let idx = gid.x;
  if (idx >= arrayLength(&buf)) { return; }
  buf[idx] = 0u;
}
`;

/**
 * 65,536 GPU Lagrangian Particle Tracers:
 * RK2 midpoint advection in live Hele-Shaw velocity + Jeffery-orbit shear-aligned mica glint
 * + atomic fixed-point RGB/shimmer splat into 256×256 accumulation plane.
 */
export const LIVING_TRACER_STEP_WGSL = /* wgsl */ `
${LIVING_UNIFORM_STRUCT}
${HASH_HELPERS}

@group(0) @binding(0) var<uniform> U: LivingUniforms;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var velTex: texture_2d<f32>;
@group(0) @binding(3) var dyeTex: texture_2d<f32>;
@group(0) @binding(4) var<storage, read_write> tracers: array<vec4f>;
@group(0) @binding(5) var<storage, read_write> splatBuf: array<atomic<u32>>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let idx = gid.x;
  if (idx >= ${TRACER_COUNT}u) { return; }

  var p = tracers[idx];
  var pos = p.xy;
  var orient = p.z;
  var age = p.w + U.dt * 0.11;

  let n = u32(U.gridSize);
  let eps = 1.0 / U.gridSize;
  let advScale = U.dt * 0.36;

  // RK2 midpoint advection in live Hele-Shaw velocity field
  let v0 = textureSampleLevel(velTex, linSamp, pos, 0.0).xy;
  let midPos = clamp(pos + v0 * (0.5 * advScale), vec2f(0.01), vec2f(0.99));
  let v1 = textureSampleLevel(velTex, linSamp, midPos, 0.0).xy;

  // Subtle thermal curl so tracers keep silky motion even during quiet passages
  let speed = length(v1);
  let drift = vec2f(
    sin(pos.y * 14.0 + U.time * 0.45),
    cos(pos.x * 14.0 - U.time * 0.38)
  ) * (0.00055 * (1.0 - smoothstep(0.04, 0.35, speed)));

  pos = pos + v1 * advScale + drift;

  // Respawn particles leaving the circular dish or reaching end of life
  let rel = pos - vec2f(0.5);
  let r2 = dot(rel, rel);
  if (r2 > 0.235 || age > 1.0) {
    let seed = idx * 1664525u + u32(U.frame) * 1013904223u;
    let h = hash21(seed);
    let rr = 0.465 * sqrt(h.x);
    let th = h.y * 6.2831853;
    pos = vec2f(0.5) + vec2f(cos(th), sin(th)) * rr;
    orient = hash11(seed + 7919u) * 6.2831853;
    age = 0.0;
  }

  // Local 2D velocity gradient tensor -> Jeffery orbit for oblate mica platelets
  let vR = textureSampleLevel(velTex, linSamp, clamp(pos + vec2f(eps, 0.0), vec2f(0.005), vec2f(0.995)), 0.0).xy;
  let vL = textureSampleLevel(velTex, linSamp, clamp(pos - vec2f(eps, 0.0), vec2f(0.005), vec2f(0.995)), 0.0).xy;
  let vU = textureSampleLevel(velTex, linSamp, clamp(pos + vec2f(0.0, eps), vec2f(0.005), vec2f(0.995)), 0.0).xy;
  let vD = textureSampleLevel(velTex, linSamp, clamp(pos - vec2f(0.0, eps), vec2f(0.005), vec2f(0.995)), 0.0).xy;

  let dudx = (vR.x - vL.x) * 0.5 / eps;
  let dvdx = (vR.y - vL.y) * 0.5 / eps;
  let dudy = (vU.x - vD.x) * 0.5 / eps;
  let dvdy = (vU.y - vD.y) * 0.5 / eps;

  let omega = dvdx - dudy;
  let exx = 0.5 * (dudx - dvdy);
  let exy = 0.5 * (dudy + dvdx);
  let shearRate = sqrt(exx * exx + exy * exy);

  // Jeffery's equation: d(phi)/dt = 0.5*omega + lambda_J * (exy*cos(2phi) - exx*sin(2phi))
  let lambdaJ = 0.86;
  let dPhi = 0.5 * omega + lambdaJ * (exy * cos(2.0 * orient) - exx * sin(2.0 * orient));
  orient = orient + clamp(dPhi, -8.0, 8.0) * U.dt;

  tracers[idx] = vec4f(pos, orient, age);

  // Sample local pigment and compute specular mica alignment glint
  let dye = textureSampleLevel(dyeTex, linSamp, pos, 0.0);
  let rawRgb = max(dye.rgb, vec3f(0.0));
  let dyeLum = dot(rawRgb, vec3f(0.299, 0.587, 0.114));
  let tint = select(vec3f(0.55, 0.78, 0.96), rawRgb / max(dyeLum, 0.12), dyeLum > 0.04);
  let lifeEnv = smoothstep(0.0, 0.10, age) * (1.0 - smoothstep(0.86, 1.0, age));
  // Concentrate tracer visibility along shear filaments rather than uniform haze
  let filament = smoothstep(0.04, 0.75, shearRate * 0.14 + speed * 1.15);

  // Specular mica flash when oblate platelet normal catches overhead/raking projector beam
  let alignGlint = pow(abs(cos(orient - U.lampAngle)), 10.0);
  let shimmer = alignGlint * U.tracerShimmer * smoothstep(0.06, 1.1, shearRate * 0.16 + speed * 1.5);

  let rgb = (tint * (0.28 + 0.52 * filament) + vec3f(1.0, 0.96, 0.88) * shimmer * 1.35) * lifeEnv * (0.25 + 0.75 * filament);
  let w = lifeEnv * (0.22 + 0.78 * filament + shimmer * 1.2);

  let cell = clamp(vec2i(floor(pos * U.gridSize)), vec2i(0), vec2i(i32(n) - 1));
  let base = (u32(cell.y) * n + u32(cell.x)) * 4u;
  atomicAdd(&splatBuf[base + 0u], u32(clamp(rgb.r * 256.0, 0.0, 65535.0)));
  atomicAdd(&splatBuf[base + 1u], u32(clamp(rgb.g * 256.0, 0.0, 65535.0)));
  atomicAdd(&splatBuf[base + 2u], u32(clamp(rgb.b * 256.0, 0.0, 65535.0)));
  atomicAdd(&splatBuf[base + 3u], u32(clamp(w * 256.0, 0.0, 65535.0)));
}
`;

/**
 * Decay & resolve Lagrangian tracer buffer into persistent `rgba16float` silk streak texture.
 * Uses semi-Lagrangian backward advection of the previous trail by a tiny factor for ultra-clean streaks.
 */
export const LIVING_TRACER_RESOLVE_WGSL = /* wgsl */ `
${LIVING_UNIFORM_STRUCT}

@group(0) @binding(0) var<uniform> U: LivingUniforms;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var prevTrail: texture_2d<f32>;
@group(0) @binding(3) var velTex: texture_2d<f32>;
@group(0) @binding(4) var<storage, read> splatBuf: array<u32>;
@group(0) @binding(5) var outTrail: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let n = u32(U.gridSize);
  if (gid.x >= n || gid.y >= n) { return; }
  let uv = (vec2f(gid.xy) + 0.5) / U.gridSize;

  // Gentle flow-following decay keeps zero-diffusion Lagrangian ribbons razor-sharp
  let v = textureSampleLevel(velTex, linSamp, uv, 0.0).xy;
  let backUv = clamp(uv - v * (U.dt * 0.14), vec2f(0.002), vec2f(0.998));
  let prev = textureSampleLevel(prevTrail, linSamp, backUv, 0.0);

  let base = (gid.y * n + gid.x) * 4u;
  let sr = f32(splatBuf[base + 0u]) / 256.0;
  let sg = f32(splatBuf[base + 1u]) / 256.0;
  let sb = f32(splatBuf[base + 2u]) / 256.0;
  let sw = f32(splatBuf[base + 3u]) / 256.0;

  // Softly compress dense particle convergence so filaments stay silky rather than clipping
  let freshRgb = vec3f(sr, sg, sb) / (1.0 + 1.15 * sw);
  let freshW = sw / (1.0 + 1.15 * sw);

  let decay = 0.855;
  let outRgb = prev.rgb * decay + freshRgb * 0.19;
  let outW = prev.a * decay + freshW * 0.19;
  textureStore(outTrail, vec2i(gid.xy), vec4f(min(outRgb, vec3f(1.5)), min(outW, 1.5)));
}
`;

/**
 * 32,768 GPU Physarum Polycephalum Chemotaxis Agents (Jones 2010):
 * 3-sensor chemotaxis (FL / F / FR) steered toward chemoattractant trail + oil meniscus nutrients,
 * advected by live Hele-Shaw velocity, depositing biomass atomically.
 */
export const LIVING_PHYSARUM_STEP_WGSL = /* wgsl */ `
${LIVING_UNIFORM_STRUCT}
${HASH_HELPERS}

@group(0) @binding(0) var<uniform> U: LivingUniforms;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var trailTex: texture_2d<f32>;
@group(0) @binding(3) var velTex: texture_2d<f32>;
@group(0) @binding(4) var derivedTex: texture_2d<f32>;
@group(0) @binding(5) var mixTex: texture_2d<f32>;
@group(0) @binding(6) var<storage, read_write> agents: array<vec4f>;
@group(0) @binding(7) var<storage, read_write> depositBuf: array<atomic<u32>>;

fn senseAt(uv: vec2f, hasMix: bool) -> f32 {
  let c = clamp(uv, vec2f(0.01), vec2f(0.99));
  let tr = textureSampleLevel(trailTex, linSamp, c, 0.0).r;
  // Pure Jones (2010) monotonic chemotaxis attraction + gentle dish rim containment.
  // Subtle coupling to fluid shear/mix only after trails establish so the whole dish self-organizes
  // into a multi-branching anastomosing vascular web of slime-mold veins.
  var nutrient = 0.0;
  if (tr > 0.12) {
    let der = textureSampleLevel(derivedTex, linSamp, c, 0.0);
    nutrient = clamp(der.z, 0.0, 1.0) * 0.005;
    if (hasMix) {
      let m = loadBilinearR(mixTex, c);
      nutrient += m * 0.004;
    }
  }
  let r = length(c - vec2f(0.5));
  let rimPenalty = smoothstep(0.455, 0.492, r) * 3.0;
  return tr + nutrient - rimPenalty;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let idx = gid.x;
  if (idx >= ${PHYSARUM_COUNT}u) { return; }

  var ag = agents[idx];
  var pos = ag.xy;
  var heading = ag.z;
  let phase = ag.w;

  let flg = u32(U.flags);
  let hasMix = (flg & 1u) != 0u;
  let seed = idx * 747796405u + u32(U.frame) * 2891336453u;

  // Tight Jones (2010) 3-sensor chemotaxis scale for 256^2 dish (SO ~ 3.5-8.5 px, SA ~ 26-48 deg)
  // Keeping SO compact prevents Ostwald coarsening from collapsing the whole dish into one ring.
  let sensorAngle = mix(0.45, 0.84, U.physarumSense);
  let sensorDist = mix(0.014, 0.034, U.physarumSense);
  let turnAngle = mix(0.48, 0.84, U.physarumSense);

  let dirF = vec2f(cos(heading), sin(heading));
  let dirL = vec2f(cos(heading - sensorAngle), sin(heading - sensorAngle));
  let dirR = vec2f(cos(heading + sensorAngle), sin(heading + sensorAngle));

  let sF = senseAt(pos + dirF * sensorDist, hasMix);
  let sL = senseAt(pos + dirL * sensorDist, hasMix);
  let sR = senseAt(pos + dirR * sensorDist, hasMix);

  let rnd = hash11(seed);
  let forkRoll = hash11(seed + 4219u);
  if (forkRoll < 0.016) {
    // Spontaneous exploratory branching keeps capillaries sprouting continuously during long shows
    heading += (rnd - 0.5) * 2.2;
  } else if (sF > sL && sF > sR) {
    heading += (rnd - 0.5) * 0.07;
  } else if (sF < sL && sF < sR) {
    heading += select(-turnAngle, turnAngle, rnd > 0.5);
  } else if (sL > sR) {
    heading -= turnAngle * (0.8 + 0.4 * rnd);
  } else if (sR > sL) {
    heading += turnAngle * (0.8 + 0.4 * rnd);
  } else {
    heading += (rnd - 0.5) * 0.36;
  }

  // Forward propulsion (~0.75-1.05 px/step on 256^2) + live Hele-Shaw fluid carry + audio surge
  let vel = textureSampleLevel(velTex, linSamp, pos, 0.0).xy;
  let stepSpeed = (0.0028 + 0.0012 * U.physarumSense + 0.0016 * U.audioBass) * (0.88 + 0.24 * phase);
  let moveDir = vec2f(cos(heading), sin(heading));
  pos = pos + moveDir * stepSpeed + vel * (U.dt * 0.14);

  // Small pioneer recycling (~0.35%/frame) seeds fresh foraging tendrils across the entire dish
  let rel = pos - vec2f(0.5);
  let dist = length(rel);
  if (dist > 0.478) {
    let nrm = rel / max(dist, 0.0001);
    pos = vec2f(0.5) + nrm * 0.475;
    heading = atan2(-nrm.y, -nrm.x) + (hash11(seed + 13u) - 0.5) * 1.4;
  } else if (hash11(seed + 9973u) < 0.0035) {
    let rh = hash21(seed + 18451u);
    let rr = 0.45 * sqrt(rh.x);
    let th = rh.y * 6.2831853;
    pos = vec2f(0.5) + vec2f(cos(th), sin(th)) * rr;
    heading = hash11(seed + 27109u) * 6.2831853;
  }

  agents[idx] = vec4f(pos, heading, phase);

  let n = u32(U.gridSize);
  let cell = clamp(vec2i(floor(pos * U.gridSize)), vec2i(0), vec2i(i32(n) - 1));
  let cellIdx = u32(cell.y) * n + u32(cell.x);
  let dep = u32(clamp((260.0 + 120.0 * U.audioLevel) * (0.7 + 0.6 * phase), 48.0, 2048.0));
  atomicAdd(&depositBuf[cellIdx], dep);
}
`;

/**
 * Physarum 3×3 isotropic diffusion-evaporation PDE + fluid-coupled trail evolution.
 * Output:
 *   .r = chemoattractant / tubular vein biomass
 *   .g = smoothed vein envelope (for glow halo)
 *   .b = fresh metabolic pulse (active cytoplasmic streaming)
 *   .a = 1.0
 */
export const LIVING_PHYSARUM_DIFFUSE_WGSL = /* wgsl */ `
${LIVING_UNIFORM_STRUCT}

@group(0) @binding(0) var<uniform> U: LivingUniforms;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var prevTrail: texture_2d<f32>;
@group(0) @binding(3) var velTex: texture_2d<f32>;
@group(0) @binding(4) var<storage, read> depositBuf: array<u32>;
@group(0) @binding(5) var outTrail: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let n = u32(U.gridSize);
  if (gid.x >= n || gid.y >= n) { return; }
  let uv = (vec2f(gid.xy) + 0.5) / U.gridSize;
  let px = 1.0 / U.gridSize;

  // Mild backward flow carry so veins bend coherently with liquid currents
  let v = textureSampleLevel(velTex, linSamp, uv, 0.0).xy;
  let baseUv = clamp(uv - v * (U.dt * 0.10), vec2f(px), vec2f(1.0 - px));

  var sumR = 0.0;
  var sumG = 0.0;
  for (var dy = -1; dy <= 1; dy++) {
    for (var dx = -1; dx <= 1; dx++) {
      let w = select(select(0.0625, 0.125, dx == 0 || dy == 0), 0.25, dx == 0 && dy == 0);
      let s = textureSampleLevel(prevTrail, linSamp, baseUv + vec2f(f32(dx), f32(dy)) * px, 0.0);
      sumR += s.r * w;
      sumG += s.g * w;
    }
  }
  let center = textureSampleLevel(prevTrail, linSamp, baseUv, 0.0);
  let diffused = mix(center.r, sumR, 0.36);

  let dep = f32(depositBuf[gid.y * n + gid.x]) / 1024.0;
  // Strong Michaelis-Menten saturation prevents any single mega-loop from outcompeting
  // the rest of the dish, sustaining a rich multi-scale anastomosing capillary network.
  let fresh = dep / (0.28 + 3.2 * dep);

  let evap = mix(0.865, 0.908, U.physarumSense);
  let nextR = clamp(diffused * evap + fresh * 0.34, 0.0, 1.30);
  let nextG = clamp(mix(sumG * 0.89, nextR, 0.28), 0.0, 1.20);
  let pulse = clamp(center.b * 0.82 + fresh * 0.52, 0.0, 1.30);

  textureStore(outTrail, vec2i(gid.xy), vec4f(nextR, nextG, pulse, 1.0));
}
`;

/**
 * 32,768 GPU Diffusion-Limited Aggregation (DLA) Brownian + fluid-advected ion walkers.
 * Performs 4 Brownian substeps per frame; attaches to neighboring crystal lattice cells with
 * sticking probability controlled by `dlaBranching` (Witten–Sander fractal dendrites).
 */
export const LIVING_DLA_WALK_WGSL = /* wgsl */ `
${LIVING_UNIFORM_STRUCT}
${HASH_HELPERS}

@group(0) @binding(0) var<uniform> U: LivingUniforms;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var latticeTex: texture_2d<f32>;
@group(0) @binding(3) var velTex: texture_2d<f32>;
@group(0) @binding(4) var<storage, read_write> walkers: array<vec4f>;
@group(0) @binding(5) var<storage, read_write> dlaDeposit: array<atomic<u32>>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let idx = gid.x;
  if (idx >= ${DLA_COUNT}u) { return; }

  var w = walkers[idx];
  var pos = w.xy;
  let n = i32(U.gridSize);
  let invN = 1.0 / U.gridSize;
  var seed = idx * 1664525u + u32(U.frame) * 374761393u + 17u;

  let v = textureSampleLevel(velTex, linSamp, clamp(pos, vec2f(0.01), vec2f(0.99)), 0.0).xy;
  let drift = v * (U.dt * 0.04);

  // 6 Brownian + radial cooling-gradient substeps per frame with genuine Witten-Sander outer birth
  // and strict cardinal tip-only Laplacian screening (D_f ~ 1.71 dendritic needles, open dark fjords).
  for (var s = 0u; s < 6u; s++) {
    seed = seed * 1664525u + 1013904223u;
    let h = hash21(seed);
    let ang = h.x * 6.2831853;
    let stepR = (1.05 + 0.35 * h.y) * invN;
    let toCenter = vec2f(0.5) - pos;
    let inward = normalize(toCenter + vec2f(1e-5)) * (0.14 * invN);
    pos = pos + vec2f(cos(ang), sin(ang)) * stepR + inward + drift;

    let rel = pos - vec2f(0.5);
    if (dot(rel, rel) > 0.232) {
      // Respawn on the outer electrolyte birth ring (r = 0.41..0.46) to preserve Laplacian screening
      let rh = hash21(seed + 7919u);
      let rr = 0.41 + 0.05 * rh.x;
      let th = rh.y * 6.2831853;
      pos = vec2f(0.5) + vec2f(cos(th), sin(th)) * rr;
    }

    let c = clamp(vec2i(floor(pos * U.gridSize)), vec2i(1), vec2i(n - 2));
    let selfMass = textureLoad(latticeTex, c, 0).r;

    if (selfMass < 0.25) {
      // Count 4-connected cardinal & 8-connected crystal neighbors
      var occ4 = 0u;
      var occ8 = 0u;
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          if (dx == 0 && dy == 0) { continue; }
          let m = textureLoad(latticeTex, c + vec2i(dx, dy), 0).r;
          if (m > 0.35) {
            occ8 += 1u;
            if (dx == 0 || dy == 0) {
              occ4 += 1u;
            }
          }
        }
      }

      // Isotropic 8-connected Witten-Sander tip screening: allow diagonal AND cardinal tips
      // (occ8 == 1, or occ8 == 2 with at most 1 cardinal neighbor) so dendrites branch organically
      // at all angles without square Manhattan grid bias, while keeping fjords razor-open.
      let isotropicTip = (occ8 == 1u) || (occ8 == 2u && occ4 <= 1u);
      let coralTip = (occ8 > 0u && occ8 <= 3u);
      if (select(coralTip, isotropicTip, U.dlaBranching > 0.35)) {
        let baseStick = mix(0.18, 0.86, U.dlaBranching);
        let stickProb = select(baseStick * 0.52, baseStick, occ8 == 1u);
        let roll = hash11(seed + 31337u);
        if (roll < stickProb) {
          let cellIdx = u32(c.y) * u32(n) + u32(c.x);
          atomicAdd(&dlaDeposit[cellIdx], 340u);
          // Respawn attached ion on the outer birth ring so new walkers diffuse from outside
          let rh = hash21(seed + 99991u);
          let rr = 0.41 + 0.05 * rh.x;
          let th = rh.y * 6.2831853;
          pos = vec2f(0.5) + vec2f(cos(th), sin(th)) * rr;
          break;
        }
      }
    }
  }

  walkers[idx] = vec4f(pos, w.z, 1.0);
}
`;

/**
 * DLA Crystal Lattice Evolution + Nucleation + Hydrodynamic Shear Fracture:
 *   .r = crystal mass (0..1)
 *   .g = crystal age / optical thickness
 *   .b = fresh growth tip luminescence
 *   .a = nucleation / fracture energy
 */
export const LIVING_DLA_EVOLVE_WGSL = /* wgsl */ `
${LIVING_UNIFORM_STRUCT}
${HASH_HELPERS}

@group(0) @binding(0) var<uniform> U: LivingUniforms;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var prevLattice: texture_2d<f32>;
@group(0) @binding(3) var velTex: texture_2d<f32>;
@group(0) @binding(4) var derivedTex: texture_2d<f32>;
@group(0) @binding(5) var mixTex: texture_2d<f32>;
@group(0) @binding(6) var<storage, read> dlaDeposit: array<u32>;
@group(0) @binding(7) var outLattice: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let n = u32(U.gridSize);
  if (gid.x >= n || gid.y >= n) { return; }
  let uv = (vec2f(gid.xy) + 0.5) / U.gridSize;
  let eps = 1.0 / U.gridSize;
  let p = vec2i(gid.xy);

  let prev = textureLoad(prevLattice, p, 0);
  var mass = prev.r;
  var age = prev.g;
  var tip = prev.b * 0.90;

  let flg = u32(U.flags);
  let hasMix = (flg & 1u) != 0u;
  let rel = uv - vec2f(0.5);
  let rad = length(rel);

  // Nucleate crisp discrete crystal seeds (center star + 4 symmetric mid-dish nuclei)
  // No random interior speckle nucleation: all dendrites grow strictly via Witten-Sander tip aggregation.
  let ang = atan2(rel.y, rel.x);
  let centerSeed = rad < eps * 2.0;
  let quadSeed = abs(rad - 0.23) < eps * 1.3 && abs(sin(ang * 2.0 + 0.45)) < 0.055;
  let isInit = U.frame < 6.0;
  if (isInit && (centerSeed || quadSeed)) {
    mass = 0.95;
    tip = 1.0;
  } else if (centerSeed && mass < 0.45) {
    mass = max(mass, 0.85);
    tip = max(tip, 0.85);
  }
  // Keep unused binding references active (derivedTex/mixTex couple gently to local supercooling)
  var supercool = 1.0 + clamp(textureSampleLevel(derivedTex, linSamp, uv, 0.0).z, 0.0, 1.0) * 0.25;
  if (hasMix) {
    let mC = loadBilinearR(mixTex, uv);
    supercool += (1.0 - abs(mC * 2.0 - 1.0)) * 0.22;
  }

  // Integrate newly aggregated DLA walkers: crisp 1-2px dendrite tips
  let dep = f32(dlaDeposit[gid.y * n + gid.x]) / 512.0;
  if (dep > 0.001) {
    let add = min(0.92, dep * supercool * (0.95 + 0.55 * U.dlaGrowth));
    mass = min(1.0, mass + add);
    tip = min(1.3, tip + add * 1.25);
  }

  // Hydrodynamic shear fracture only under strong fluid shear/kicks; young dendrites stay razor-sharp
  let vC = textureSampleLevel(velTex, linSamp, uv, 0.0).xy;
  let vR = textureSampleLevel(velTex, linSamp, clamp(uv + vec2f(eps, 0.0), vec2f(0.005), vec2f(0.995)), 0.0).xy;
  let vU = textureSampleLevel(velTex, linSamp, clamp(uv + vec2f(0.0, eps), vec2f(0.005), vec2f(0.995)), 0.0).xy;
  let shear = length(vR - vC) + length(vU - vC) + length(vC) * 0.20;
  let fracture = smoothstep(0.28, 0.80, shear + U.audioBass * 0.30) * (0.04 + 0.03 * (1.0 - U.dlaBranching));
  // Very slow melt only on mature crystals (age > 0.78) so fractal frost trees reach across the dish
  let oldMelt = smoothstep(0.78, 1.0, age) * 0.0014 * (1.15 - 0.5 * U.dlaGrowth);
  mass = max(0.0, mass - (fracture + oldMelt));

  if (mass > 0.28) {
    age = min(1.0, age + U.dt * 0.022);
  } else {
    age = max(0.0, age - U.dt * 0.16);
  }

  // Keep outside of circular dish clean
  if (rad > 0.485) {
    mass = 0.0;
    tip = 0.0;
  }

  textureStore(outLattice, p, vec4f(mass, age, tip, clamp(fracture * 12.0, 0.0, 1.0)));
}
`;

/**
 * Full-screen HDR Living Matter Composite Pass (`WebGPUPostChain` before `optics` & `stock`):
 * Composites Lagrangian tracers + Jeffery mica glint, Physarum bioluminescent tubular veins,
 * and DLA faceted refractive crystal dendrites over the live fluid plate.
 */
export const LIVING_COMPOSITE_WGSL = /* wgsl */ `
${LIVING_UNIFORM_STRUCT}

override FLIP_Y: f32 = 1.0;

struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

@vertex
fn vs(@builtin(vertex_index) vi: u32) -> VsOut {
  const P = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
  );
  let p = P[vi];
  var o: VsOut;
  o.pos = vec4f(p.x, p.y * FLIP_Y, 0.0, 1.0);
  o.uv = vec2f(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
  return o;
}

@group(0) @binding(0) var<uniform> U: LivingUniforms;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var plateTex: texture_2d<f32>;
@group(0) @binding(3) var tracerTex: texture_2d<f32>;
@group(0) @binding(4) var physarumTex: texture_2d<f32>;
@group(0) @binding(5) var dlaTex: texture_2d<f32>;
@group(0) @binding(6) var dyeTex: texture_2d<f32>;
@group(0) @binding(7) var velTex: texture_2d<f32>;

fn spatialFalloff(uv: vec2f) -> f32 {
  let mode = i32(round(U.falloffMode));
  if (mode <= 0) { return 1.0; }
  let aspect = U.res.x / max(U.res.y, 1.0);
  let centered = (uv - vec2f(0.5)) * vec2f(aspect, 1.0);
  let rDist = length(centered) * 2.0;
  let radius = max(0.06, U.falloffRadius);
  let feather = max(0.04, U.falloffSoftness * 0.65);

  if (mode == 1) {
    return 1.0 - smoothstep(radius - feather, radius + feather, rDist);
  }
  if (mode == 2) {
    let ringR = clamp(radius * (0.68 + 0.42 * U.audioBass), 0.08, 1.15);
    let band = exp(-pow((rDist - ringR) / max(0.06, feather * 0.55), 2.0));
    let harmonic = 0.6 + 0.4 * cos((rDist - ringR) * 16.0 - U.time * 4.0);
    return clamp(band * (0.72 + 0.28 * harmonic) + 0.14 * (1.0 - smoothstep(0.0, ringR, rDist)), 0.0, 1.0);
  }
  if (mode == 3) {
    let v = textureSampleLevel(velTex, linSamp, uv, 0.0).xy;
    let spd = length(v);
    return smoothstep(max(0.01, (1.0 - radius) * 0.35), max(0.06, (1.0 - radius) * 0.35 + feather * 0.7), spd);
  }
  return 1.0;
}

@fragment
fn fs(in: VsOut) -> @location(0) vec4f {
  let uv = in.uv;
  let baseSample = textureSampleLevel(plateTex, linSamp, uv, 0.0);
  var col = baseSample.rgb;

  let fall = spatialFalloff(uv);
  let eps = 1.0 / U.gridSize;
  let dye = textureSampleLevel(dyeTex, linSamp, uv, 0.0).rgb;
  let dyeLum = dot(max(dye, vec3f(0.0)), vec3f(0.299, 0.587, 0.114));
  let dishTint = select(vec3f(0.42, 0.92, 0.85), max(dye, vec3f(0.0)) / max(dyeLum, 0.12), dyeLum > 0.04);

  let lDir = normalize(vec3f(cos(U.lampAngle) * 0.55, sin(U.lampAngle) * 0.55, 0.82));

  // 1. Lagrangian Particle Tracers + Jeffery-orbit mica shimmer
  let tAmt = U.particleTracers * fall;
  if (tAmt > 0.001) {
    let tr = textureSampleLevel(tracerTex, linSamp, uv, 0.0);
    let trEdge = smoothstep(0.05, 0.58, tr.a);
    let baseLum = dot(col, vec3f(0.299, 0.587, 0.114));
    // Subtractive combed pigment on bright lamp grounds (e.g. Ebru Marble); luminous silk on dark grounds
    let lightGround = smoothstep(0.45, 0.85, baseLum);
    let pigmentStreak = col * mix(vec3f(1.0), clamp(tr.rgb * 1.15 + vec3f(0.12), vec3f(0.18), vec3f(1.0)), 0.78);
    let darkSilk = col * 0.88 + tr.rgb * 0.72;
    let combined = mix(darkSilk, pigmentStreak, lightGround);
    col = mix(col, combined, clamp(tAmt * trEdge * 0.75, 0.0, 0.82));
    // Crisp specular mica flash without white-out
    col += tr.rgb * (tAmt * 0.22 * U.tracerShimmer * trEdge * (1.0 - 0.65 * lightGround));
  }

  // 2. Physarum Polycephalum Bioluminescent Vascular Network
  let pAmt = U.physarum * fall;
  if (pAmt > 0.001) {
    let ph = textureSampleLevel(physarumTex, linSamp, uv, 0.0);
    let phR = textureSampleLevel(physarumTex, linSamp, clamp(uv + vec2f(eps, 0.0), vec2f(0.0), vec2f(1.0)), 0.0).r;
    let phL = textureSampleLevel(physarumTex, linSamp, clamp(uv - vec2f(eps, 0.0), vec2f(0.0), vec2f(1.0)), 0.0).r;
    let phU = textureSampleLevel(physarumTex, linSamp, clamp(uv + vec2f(0.0, eps), vec2f(0.0), vec2f(1.0)), 0.0).r;
    let phD = textureSampleLevel(physarumTex, linSamp, clamp(uv - vec2f(0.0, eps), vec2f(0.0), vec2f(1.0)), 0.0).r;

    let g = vec2f(phR - phL, phU - phD) * 5.0;
    let nrm = normalize(vec3f(-g.x, -g.y, 0.32));
    let ndl = max(0.0, dot(nrm, lDir));
    let spec = pow(max(0.0, dot(nrm, normalize(lDir + vec3f(0.0, 0.0, 1.0)))), 22.0);

    // High-contrast tubular vein ridges over a dark microscopy bed so branching arteries stand out cleanly
    let core = smoothstep(0.18, 0.68, ph.r);
    let rimRidge = smoothstep(0.04, 0.38, length(g)) * smoothstep(0.08, 0.42, ph.r);
    let halo = smoothstep(0.06, 0.45, ph.g) * (1.0 - core * 0.72);
    let veinTint = mix(vec3f(0.14, 0.95, 0.74), vec3f(1.0, 0.80, 0.22), clamp(ph.b * 0.90, 0.0, 1.0));
    let tintedVein = mix(veinTint, dishTint * 1.05 + vec3f(0.10), 0.26);

    // Dark-field contrast floor between veins
    col = col * mix(1.0, 0.44, clamp(pAmt * (1.0 - core * 0.78), 0.0, 0.60));
    let veinLight = tintedVein * (core * (0.56 + 0.72 * ndl) + rimRidge * 0.50 + halo * 0.16)
      + vec3f(1.0, 0.96, 0.82) * (spec * core * 0.48);
    col += veinLight * (pAmt * 0.92);
  }

  // 3. Diffusion-Limited Aggregation (DLA) Crystalline Dendrites
  let dAmt = U.dlaGrowth * fall;
  if (dAmt > 0.001) {
    let dl = textureSampleLevel(dlaTex, linSamp, uv, 0.0);
    let dR = textureSampleLevel(dlaTex, linSamp, clamp(uv + vec2f(eps, 0.0), vec2f(0.0), vec2f(1.0)), 0.0).r;
    let dL = textureSampleLevel(dlaTex, linSamp, clamp(uv - vec2f(eps, 0.0), vec2f(0.0), vec2f(1.0)), 0.0).r;
    let dU = textureSampleLevel(dlaTex, linSamp, clamp(uv + vec2f(0.0, eps), vec2f(0.0), vec2f(1.0)), 0.0).r;
    let dD = textureSampleLevel(dlaTex, linSamp, clamp(uv - vec2f(0.0, eps), vec2f(0.0), vec2f(1.0)), 0.0).r;

    let cg = vec2f(dR - dL, dU - dD) * 7.5;
    let cn = normalize(vec3f(-cg.x, -cg.y, 0.26));
    let facet = pow(max(0.0, dot(cn, normalize(lDir + vec3f(0.0, 0.0, 1.0)))), 32.0);
    let rim = smoothstep(0.08, 0.58, length(cg));
    let crystal = smoothstep(0.28, 0.72, dl.r);

    // Subtle crystalline refraction through dendritic ice/salt facets
    let refrUv = clamp(uv + cg * (0.0035 * crystal * dAmt), vec2f(0.002), vec2f(0.998));
    let refrCol = textureSampleLevel(plateTex, linSamp, refrUv, 0.0).rgb;

    // Dark-glass backdrop between crystal dendrites so frost needles glint crisply
    col = col * mix(1.0, 0.58, clamp(dAmt * (1.0 - crystal), 0.0, 0.45));
    let iceCol = mix(vec3f(0.56, 0.86, 1.0), dishTint * 0.7 + vec3f(0.38, 0.54, 0.74), 0.35);
    let crystalCol = refrCol * mix(vec3f(1.0), iceCol * 0.95, crystal * 0.55)
      + iceCol * (rim * crystal * 0.62)
      + vec3f(1.0, 0.99, 0.96) * (facet * crystal * 0.95)
      + vec3f(0.45, 0.88, 1.0) * (dl.b * 0.42);

    col = mix(col, crystalCol, clamp(dAmt * max(crystal, dl.b * 0.38), 0.0, 0.92));
  }

  // Soft HDR headroom safety
  let safe = max(col, vec3f(0.0));
  return vec4f(select(safe / (1.0 + max(safe - vec3f(1.35), vec3f(0.0)) * 0.45), safe, U.physical > 0.5), baseSample.a);
}
`;
