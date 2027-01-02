/**
 * WebGPU Cartridge fragment shader preamble and solver-field bindings (PLAN 34a-10, 34a-16, 34a-18).
 *
 * Every Cartridge running inside ChromaGlass's live WebGPU render graph shares this
 * fixed 15-binding `@group(0)` layout so user and built-in shaders receive zero-copy access to:
 *   - `plateTex`         (@binding 3): the lit ChromaGlass liquid plate (Beer–Lambert, caustics, bubbles, ferrofluid)
 *   - `fluidVel`         (@binding 4): Layer-0 packed Hele-Shaw velocity `xy` + speed/heat `zw`
 *   - `fluidDye`         (@binding 5): Layer-0 packed liquid pigment RGBA
 *   - `fluidField`       (@binding 6): Layer-0 derived surface normals `xy`, meniscus edge `z`, optical height `w`
 *   - `prevFrame`        (@binding 7): ping-pong previous Cartridge output frame
 *   - `audioTex`         (@binding 8): 256×2 RGBA8 live FFT spectrum (`y = 0.25`) + waveform (`y = 0.75`)
 *   - `noiseTex`         (@binding 9): 256×256 RGBA8 tileable procedural noise (`repeatSamp`)
 *   - `faradayEta`       (@binding 10): live `FaradayPlate.eta` standing-wave height buffer (`n×n` f32, metres; 1 element = off)
 *   - `surfaceHeightTex` (@binding 11): live `SurfaceHeight` oil-layer thickness (`r32float`, metres; 1×1 = off)
 *   - `mixTex`           (@binding 12): live oil/water phase fraction (`mix.r` = oil share; 1×1 = off)
 *   - `nematicQTex`      (@binding 13): live 2D Beris–Edwards Q-tensor `(Q_xx, Q_xy, S, qCharge)` (`rgba32float`; 1×1 = off)
 *   - `cg_polymer`       (@binding 15): the elastic liquid's stretch `(Cxx, Cxy, Cyy, other)`, 1 along each axis at rest, `other` the share that is ferrofluid or oil (`rgba32float`, gpu/polymerPlate.ts; 1×1 = off)
 *   - `cg_walkers`       (@binding 16): the walking drops, `[0] = (radius, how many, the dish's width, 1)` then `(x, y, vx, vy)` each, metres (gpu/walkers.ts; 1 element = off)
 */

/** Number of f32 scalars in `CartridgeUniforms` (416 bytes, 16-byte aligned). */
/*
  96 floats until 2027-01 (PLAN 34a-22): the last eight are the plate's own
  view (its turn and its shot), laid after the 64 parameters so every offset
  an effect already reads stays where it was.
*/
export const CARTRIDGE_UNIFORM_FLOATS = 104;

/** Shared vertex shader and `@group(0)` bindings prepended to Cartridge WGSL snippets. */
export const CARTRIDGE_PREAMBLE_WGSL = /* wgsl */ `
override FLIP_Y: f32 = 1.0;

struct CartridgeUniforms {
  res: vec2f,
  time: f32,
  frame: f32,
  bpm: f32,
  beatPos: f32,
  barPhase: f32,
  onset: f32,
  energy: f32,
  bass: f32,
  mid: f32,
  treble: f32,
  level: f32,
  hit: f32,
  gain: f32,
  speed: f32,
  lamp: f32,
  night: f32,
  mixAmount: f32,
  flags: f32,
  col0: vec4f,
  col1: vec4f,
  col2: vec4f,
  p: array<vec4f, 16>,
  // The plate's view as its display maps a pixel (uvToFluid, wgsl/plate/lighting.ts): cos and sin of the turn, the shot's zoom; then the shot's centre.
  plateView: vec4f,
  plateCentre: vec4f,
};

@group(0) @binding(0) var<uniform> U: CartridgeUniforms;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var repeatSamp: sampler;
@group(0) @binding(3) var plateTex: texture_2d<f32>;
@group(0) @binding(4) var fluidVel: texture_2d<f32>;
@group(0) @binding(5) var fluidDye: texture_2d<f32>;
@group(0) @binding(6) var fluidField: texture_2d<f32>;
@group(0) @binding(7) var prevFrame: texture_2d<f32>;
@group(0) @binding(8) var audioTex: texture_2d<f32>;
@group(0) @binding(9) var noiseTex: texture_2d<f32>;
@group(0) @binding(10) var<storage, read> faradayEta: array<f32>;
@group(0) @binding(11) var surfaceHeightTex: texture_2d<f32>;
@group(0) @binding(12) var mixTex: texture_2d<f32>;
@group(0) @binding(13) var nematicQTex: texture_2d<f32>;
// The plate's real surface, layer 0 then layer 1 (wgsl/plateSurface.ts packs it; wgsl/lensSurface.ts reads it). 16 bytes of zeros when the plate wrote none.
@group(0) @binding(14) var<storage, read> cg_plateSurface: array<u32>;
// The elastic liquid's stretch (Cxx, Cxy, Cyy, and the share that holds no threads) under Physics Lens 2 (gpu/polymerPlate.ts); one cell of zeros when it is off.
@group(0) @binding(15) var cg_polymer: texture_2d<f32>;
// The drops walking on the shaken dish under Physics Lens 6 (gpu/walkers.ts): radius, how many and the dish's width, then each one's place and speed in metres; 16 bytes of zeros when there are none.
@group(0) @binding(16) var<storage, read> cg_walkers: array<vec4f>;

struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

@vertex fn vs(@builtin(vertex_index) i: u32) -> VsOut {
  var pts = array<vec2f, 6>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
    vec2f(-1.0,  1.0), vec2f(1.0, -1.0), vec2f( 1.0, 1.0),
  );
  let p = pts[i];
  var out: VsOut;
  out.pos = vec4f(p.x, p.y * FLIP_Y, 0.0, 1.0);
  out.uv = vec2f(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
  return out;
}

// Read Cartridge parameter slot 0..63 from packed vec4f array U.p.
fn param(idx: u32) -> f32 {
  let v = U.p[min(idx >> 2u, 15u)];
  let lane = idx & 3u;
  return select(select(select(v.x, v.y, lane == 1u), v.z, lane == 2u), v.w, lane == 3u);
}

// Aspect-correct screen UV -> fluid plate UV matching plate/lighting.ts uvToFluid (1:1 circular dish, strictly inside rim).
fn fluidUv(uv: vec2f) -> vec2f {
  let scale = max(U.res.x, U.res.y) * 1.5;
  return clamp((uv - 0.5) * U.res / max(scale, 64.0) + 0.5, vec2f(0.002), vec2f(0.998));
}

// Size of 1 screen pixel in fluid plate UV units.
fn fluidPx() -> f32 {
  return 1.0 / max(max(U.res.x, U.res.y) * 1.5, 64.0);
}

// Convert a fluid-space velocity displacement to aspect-correct screen UV for prevFrame / plateTex advection.
fn screenAdvect(uv: vec2f, vel: vec2f, k: f32) -> vec2f {
  let scale = max(U.res.x, U.res.y) * 1.5;
  let duv = vel * k * (scale / max(U.res, vec2f(64.0)));
  return clamp(uv - clamp(duv, vec2f(-0.04), vec2f(0.04)), vec2f(0.001), vec2f(0.999));
}

// NaN / Inf sanitizers so a transient solver spike never poisons feedback frames.
fn safe1(v: f32) -> f32 {
  return select(0.0, clamp(v, -1e4, 1e4), v == v && abs(v) < 1e5);
}
fn safe2(v: vec2f) -> vec2f { return vec2f(safe1(v.x), safe1(v.y)); }
fn safe3(v: vec3f) -> vec3f { return vec3f(safe1(v.x), safe1(v.y), safe1(v.z)); }
fn safe4(v: vec4f) -> vec4f { return vec4f(safe1(v.x), safe1(v.y), safe1(v.z), safe1(v.w)); }

// Live Faraday standing-wave surface elevation eta (in metres) bilinearly sampled from faradayEta.
// Returns 0.0 when no live FaradayPlate buffer is bound (arrayLength == 1).
fn sampleFaradayEta(uv: vec2f) -> f32 {
  let total = arrayLength(&faradayEta);
  if (total < 4u) { return 0.0; }
  let n = u32(round(sqrt(f32(total))));
  if (n < 2u || n * n != total) { return 0.0; }
  let q = clamp(uv, vec2f(0.0), vec2f(0.9999)) * f32(n - 1u);
  let i0 = vec2u(floor(q));
  let i1 = min(i0 + vec2u(1u), vec2u(n - 1u));
  let f = fract(q);
  let a = faradayEta[i0.y * n + i0.x];
  let b = faradayEta[i0.y * n + i1.x];
  let c = faradayEta[i1.y * n + i0.x];
  let d = faradayEta[i1.y * n + i1.x];
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Live SurfaceHeight oil-layer thickness (in metres) bilinearly loaded from r32float surfaceHeightTex.
// Uses textureLoad (unfilterable-float) so it works on every WebGPU adapter.
fn sampleSurfaceH(uv: vec2f) -> f32 {
  let dims = textureDimensions(surfaceHeightTex);
  if (dims.x <= 1u || dims.y <= 1u) { return 0.0; }
  let q = clamp(uv, vec2f(0.0), vec2f(0.9999)) * vec2f(f32(dims.x - 1u), f32(dims.y - 1u));
  let p0 = vec2i(floor(q));
  let p1 = min(p0 + vec2i(1), vec2i(dims) - vec2i(1));
  let f = fract(q);
  let a = textureLoad(surfaceHeightTex, p0, 0).x;
  let b = textureLoad(surfaceHeightTex, vec2i(p1.x, p0.y), 0).x;
  let c = textureLoad(surfaceHeightTex, vec2i(p0.x, p1.y), 0).x;
  let d = textureLoad(surfaceHeightTex, p1, 0).x;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Live oil/water phase fraction (mix.r in [0, 1]) bilinearly loaded from mixTex.
// Uses textureLoad (unfilterable-float) so it works on every WebGPU adapter.
fn sampleOilPhase(uv: vec2f) -> f32 {
  let dims = textureDimensions(mixTex);
  if (dims.x <= 1u || dims.y <= 1u) { return 0.0; }
  let q = clamp(uv, vec2f(0.0), vec2f(0.9999)) * vec2f(f32(dims.x - 1u), f32(dims.y - 1u));
  let p0 = vec2i(floor(q));
  let p1 = min(p0 + vec2i(1), vec2i(dims) - vec2i(1));
  let f = fract(q);
  let a = textureLoad(mixTex, p0, 0).x;
  let b = textureLoad(mixTex, vec2i(p1.x, p0.y), 0).x;
  let c = textureLoad(mixTex, vec2i(p0.x, p1.y), 0).x;
  let d = textureLoad(mixTex, p1, 0).x;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Live 2D Beris–Edwards Q-tensor (Q_xx, Q_xy, S, qCharge) bilinearly loaded from rgba32float nematicQTex.
// Returns vec4f(0.0) when Active Nematic is off (1x1 blank bound).
fn sampleNematicQ(uv: vec2f) -> vec4f {
  let dims = textureDimensions(nematicQTex);
  if (dims.x <= 1u || dims.y <= 1u) { return vec4f(0.0); }
  let q = clamp(uv, vec2f(0.0), vec2f(0.9999)) * vec2f(f32(dims.x - 1u), f32(dims.y - 1u));
  let p0 = vec2i(floor(q));
  let p1 = min(p0 + vec2i(1), vec2i(dims) - vec2i(1));
  let f = fract(q);
  let a = textureLoad(nematicQTex, p0, 0);
  let b = textureLoad(nematicQTex, vec2i(p1.x, p0.y), 0);
  let c = textureLoad(nematicQTex, vec2i(p0.x, p1.y), 0);
  let d = textureLoad(nematicQTex, p1, 0);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

/**
 * Wrap a user Cartridge WGSL body with the shared ChromaGlass preamble.
 * Authors may define either `fn cartridge(uv: vec2f) -> vec4f` or a custom `@fragment fn fs`.
 */
export function wrapCartridgeWgsl(userCode: string): string {
  const body = String(userCode || '').trim();
  if (!body) return `${CARTRIDGE_PREAMBLE_WGSL}\n@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f { return textureSample(plateTex, samp, uv); }\n`;
  if (/@fragment\b/.test(body)) {
    return `${CARTRIDGE_PREAMBLE_WGSL}\n${body}\n`;
  }
  return `${CARTRIDGE_PREAMBLE_WGSL}\n${body}\n@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f { return cartridge(uv); }\n`;
}

/**
 * Built-in Solver-Driven Hybrid reference shader:
 * advects a crisp neon vector grid using the live Hele-Shaw velocity texture (`fluidVel`),
 * refracts the real liquid plate (`plateTex`) along surface normals (`fluidField.xy`),
 * and blends meniscus highlights (`fluidField.z`) with live audio reactivity.
 */
export const DEFAULT_FLUID_HYBRID_WGSL = /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let velSample = textureSample(fluidVel, samp, uv);
  let fieldSample = textureSample(fluidField, samp, uv);
  let dyeSample = textureSample(fluidDye, samp, uv);
  let vel = velSample.xy;
  let normal = fieldSample.xy;
  let meniscus = clamp(abs(fieldSample.z), 0.0, 1.0);

  let warpAmt = max(0.02, param(0u));
  let gridScale = max(4.0, param(1u));
  let warpedUv = uv - vel * (0.045 * warpAmt) + normal * (0.014 * warpAmt);
  let plateCol = textureSample(plateTex, samp, clamp(warpedUv, vec2f(0.001), vec2f(0.999))).rgb;

  let g = abs(fract(warpedUv * gridScale - 0.5) - 0.5) / max(vec2f(0.001), fwidth(warpedUv * gridScale));
  let line = 1.0 - min(min(g.x, g.y), 1.0);
  let speedGlow = clamp(length(vel) * 1.4, 0.0, 1.0);
  let gridCol = mix(U.col0.rgb, U.col1.rgb, speedGlow) * line * (0.35 + 0.65 * speedGlow + 0.4 * U.hit);
  let edgeGlow = U.col2.rgb * meniscus * (0.25 + 0.35 * U.bass);
  let combined = plateCol * 0.78 + gridCol + edgeGlow + dyeSample.rgb * 0.08;
  return vec4f(mix(plateCol, combined, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`;
