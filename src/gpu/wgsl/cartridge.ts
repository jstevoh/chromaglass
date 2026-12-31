/**
 * WebGPU Cartridge fragment shader preamble and solver-field bindings (PLAN 34a-10).
 *
 * Every Cartridge running inside ChromaGlass's live WebGPU render graph shares this
 * fixed 10-binding `@group(0)` layout so user shaders receive zero-copy access to:
 *   - `plateTex`   (@binding 3): the lit ChromaGlass liquid plate (Beer–Lambert, caustics, bubbles, ferrofluid)
 *   - `fluidVel`   (@binding 4): Layer-0 packed Hele-Shaw velocity `xy` + speed/heat `zw`
 *   - `fluidDye`   (@binding 5): Layer-0 packed liquid pigment RGBA
 *   - `fluidField` (@binding 6): Layer-0 derived surface normals `xy`, meniscus edge `z`, optical height `w`
 *   - `prevFrame`  (@binding 7): ping-pong previous Cartridge output frame
 *   - `audioTex`   (@binding 8): 256×2 RGBA8 live FFT spectrum (`y = 0.25`) + waveform (`y = 0.75`)
 *   - `noiseTex`   (@binding 9): 256×256 RGBA8 tileable procedural noise (`repeatSamp`)
 */

/** Number of f32 scalars in `CartridgeUniforms` (384 bytes, 16-byte aligned). */
export const CARTRIDGE_UNIFORM_FLOATS = 96;

/** Shared vertex shader and `@group(0)` bindings prepended to Cartridge WGSL snippets. */
export const CARTRIDGE_PREAMBLE_WGSL = /* wgsl */ `
override FLIP_Y: f32 = 1.0;

struct CartridgeUniforms {
  res: vec2f,
  time: f32,
  frame: f32,
  bpm: f32,
  beatPhase: f32,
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
  out.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  return out;
}

// Read Cartridge parameter slot 0..63 from packed vec4f array U.p.
fn param(idx: u32) -> f32 {
  let v = U.p[min(idx >> 2u, 15u)];
  let lane = idx & 3u;
  return select(select(select(v.x, v.y, lane == 1u), v.z, lane == 2u), v.w, lane == 3u);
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
