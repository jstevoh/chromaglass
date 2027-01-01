/**
 * Part 1 Proven Liquid Physics — WebGPU Solver-Driven Cartridges (PLAN 34a-10).
 *
 * All ten shaders run directly inside `WebGPUCartridgePass` on top of the live
 * Hele-Shaw fluid solver's GPU textures (`plateTex`, `fluidVel`, `fluidDye`,
 * `fluidField`, `prevFrame`, `noiseTex`) and inherit ChromaGlass's Kodak film
 * stocks, projector dimmer, Night Lamp glass, flash guard, and keystone output.
 *
 * Every cartridge treats `U.col0`, `U.col1`, `U.col2` as the active look's
 * three vivid working harmony colors (fed from `view.harmony` in `draw.ts`
 * with built-in hex fallback), keeping deep obsidian troughs separate so
 * shared cartridges (`rheoscopic-mica`, `schlieren-optics`, `elastic-turbulence`,
 * `cholesteric-opal`, `pilot-wave`) carry distinct jewel identities per look.
 */

export interface BuiltInPhysicsCartridge {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly usesFeedback: boolean;
  readonly defaultParams: readonly number[];
  readonly palette: readonly [string, string, string];
  readonly wgsl: string;
}

export const BUILTIN_PHYSICS_CARTRIDGES: readonly BuiltInPhysicsCartridge[] = [
  {
    id: 'rheoscopic-mica',
    name: 'Rheoscopic Kalliroscope Mica',
    description: 'Anisotropic microscopic guanine/mica platelets aligned along the live fluid strain tensor (∇u), turning laminar swirls and vortices into jewel-iridescent pearlescent silk.',
    usesFeedback: true,
    defaultParams: [0.85, 0.72, 0.55, 0.22],
    palette: ['#4b2dff', '#00a99d', '#ffb300'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let stepUv = px * 1.65;
  let vC = textureSample(fluidVel, samp, uv).xy;
  let vR = textureSample(fluidVel, samp, clamp(uv + vec2f(stepUv.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let vL = textureSample(fluidVel, samp, clamp(uv - vec2f(stepUv.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let vU = textureSample(fluidVel, samp, clamp(uv + vec2f(0.0, stepUv.y), vec2f(0.001), vec2f(0.999))).xy;
  let vD = textureSample(fluidVel, samp, clamp(uv - vec2f(0.0, stepUv.y), vec2f(0.001), vec2f(0.999))).xy;
  let field = textureSample(fluidField, samp, uv);

  // Rate-of-strain tensor components (Jeffery-orbit platelet alignment)
  let dvdx = (vR - vL) * 0.5;
  let dvdy = (vU - vD) * 0.5;
  let sxx = dvdx.x;
  let syy = dvdy.y;
  let sxy = 0.5 * (dvdx.y + dvdy.x);
  let vort = dvdx.y - dvdy.x;
  let shearMag = sqrt(max(0.0, (sxx - syy) * (sxx - syy) + 4.0 * sxy * sxy)) + abs(vort) * 0.65;

  // Principal strain angle drives platelet tilt relative to smooth directional studio rim lamp
  let theta = 0.5 * atan2(2.0 * sxy, sxx - syy + 1e-5);
  let lampAng = U.time * 0.14;
  let shearNorm = tanh(shearMag * 3.8 + length(field.xy) * 0.85);
  let nrm = normalize(vec3f(cos(theta) * (0.42 + shearNorm * 1.25), sin(theta) * (0.42 + shearNorm * 1.25), 1.0));
  let lightDir = normalize(vec3f(cos(lampAng) * 0.72, sin(lampAng) * 0.72, 0.68));
  let spec = pow(max(0.0, dot(nrm, lightDir)), 9.0);
  let silkPhase = sin(theta - lampAng + tanh(length(vC) * 2.1) * 2.6 + tanh(field.w) * 1.8);
  let silk = pow(abs(silkPhase), 2.0);
  let band2 = 0.5 + 0.5 * cos(theta * 2.0 + tanh(field.z) * 2.2 - U.time * 0.18);

  // Fine pearlescent mica shimmer advected smoothly with fluid velocity
  let grainUv = uv * 4.5 - vC * 0.08 + vec2f(U.time * 0.012, -U.time * 0.009);
  let sparkle = textureSample(noiseTex, repeatSamp, grainUv).r;
  let micro = smoothstep(0.62, 0.96, sparkle) * (0.12 + shearNorm * 0.32);

  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let prev = textureSample(prevFrame, samp, clamp(uv - vC * 0.008, vec2f(0.001), vec2f(0.999))).rgb;

  // Jewel-saturated pearlescent silk driven by active look harmony (col0/col1/col2) and live fluid dye
  let sheen = clamp(shearNorm * 1.15 + tanh(length(vC) * 1.2) * 0.55, 0.0, 1.35);
  let jewelBase = mix(U.col0.rgb, U.col1.rgb, silk);
  let jewelShift = mix(jewelBase, U.col2.rgb, clamp(band2 * 0.65 + spec * 0.35, 0.0, 1.0));
  let dyeChroma = max(dye, vec3f(0.02)) / max(0.35, max(dye.r, max(dye.g, dye.b)));
  let silkHue = mix(jewelShift, jewelShift * 0.45 + dyeChroma * 0.72, clamp(param(2u) * 0.75, 0.0, 0.78));

  let deepTrough = vec3f(0.008, 0.012, 0.024) + U.col0.rgb * 0.045;
  let plateAccent = min(plateCol, vec3f(0.85)) * clamp(param(3u), 0.0, 0.25) * (0.35 + 0.65 * (1.0 - silk * 0.45));
  let specCol = mix(U.col2.rgb, vec3f(1.0, 0.96, 0.90), 0.42);
  let fresh = deepTrough
    + silkHue * (0.10 + sheen * (0.62 + 0.48 * silk))
    + specCol * (spec * (0.38 + sheen * 0.52) + micro * 0.30)
    + plateAccent;

  let rawCol = mix(prev * 0.88, fresh, 0.38);
  // Saturation-preserving highlight rolloff (never washes bright shear ribbons out to flat white)
  let peak = max(rawCol.r, max(rawCol.g, rawCol.b));
  let outCol = rawCol * (1.0 / (1.0 + peak * 0.38));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'schlieren-optics',
    name: 'Color-Grid Schlieren Optics',
    description: 'Virtual knife-edge & color-grid focal-plane filter turning invisible refractive-index gradients (∇n from surface height, velocity heat, and pressure) into razor-sharp prism-colored ribbons.',
    usesFeedback: true,
    defaultParams: [1.45, 0.65, 0.16, 0.0],
    palette: ['#ff7b00', '#00a99d', '#e0119d'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let fieldC = textureSample(fluidField, samp, uv);
  let velC = textureSample(fluidVel, samp, uv);
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let fR = textureSample(fluidField, samp, clamp(uv + vec2f(px.x * 2.0, 0.0), vec2f(0.001), vec2f(0.999)));
  let fL = textureSample(fluidField, samp, clamp(uv - vec2f(px.x * 2.0, 0.0), vec2f(0.001), vec2f(0.999)));
  let fU = textureSample(fluidField, samp, clamp(uv + vec2f(0.0, px.y * 2.0), vec2f(0.001), vec2f(0.999)));
  let fD = textureSample(fluidField, samp, clamp(uv - vec2f(0.0, px.y * 2.0), vec2f(0.001), vec2f(0.999)));

  // Optical ray deflection proportional to refractive-index gradient ∇n (bounded by finite slit aperture)
  let gain = clamp(param(0u), 0.40, 2.0);
  let dH = vec2f(fR.w - fL.w, fU.w - fD.w);
  let grad = (fieldC.xy * 0.72 + dH * 1.85 + velC.xy * 0.78) * gain;
  let deflRaw = length(grad);
  let defl = tanh(deflRaw * 0.58);
  let ang = atan2(grad.y, grad.x);

  // Vivid rainbow color-grid focal-plane filter driven by deflection angle & active look harmony
  let w0 = pow(max(0.0, cos(ang - 0.25)), 1.6);
  let w1 = pow(max(0.0, cos(ang - 2.35)), 1.6);
  let w2 = pow(max(0.0, cos(ang + 1.85)), 1.6);
  let harmonic = U.col0.rgb * w0 + U.col1.rgb * w1 + U.col2.rgb * w2;
  let prism = vec3f(
    0.5 + 0.5 * cos(ang * 1.5 + defl * 3.6),
    0.5 + 0.5 * cos(ang * 1.5 + defl * 3.6 - 2.094),
    0.5 + 0.5 * cos(ang * 1.5 + defl * 3.6 - 4.188)
  );
  let spectral = mix(harmonic * 1.25, prism * 1.15, 0.36) * (0.72 + 0.32 * sin(defl * 5.6 - U.time * 0.45));

  // Smooth shadowgraph Laplacian filaments (fine refractive caustics without sub-pixel flicker)
  let lapRaw = abs((fR.w + fL.w + fU.w + fD.w) - 4.0 * fieldC.w) * 5.0 * gain;
  let shock = pow(tanh(lapRaw * 0.48), 2.1) * 0.68 + pow(tanh(abs(fieldC.z) * 0.48), 2.2) * 0.38;

  // Deep obsidian dark-field ground with jewel-saturated refractive ribbons (no grey/white washout)
  let knifeEdge = smoothstep(0.08, 0.74, defl) * (0.86 + 0.14 * U.level);
  let obsidian = vec3f(0.005, 0.007, 0.014) + dye * 0.06;
  let rimHue = mix(spectral, vec3f(1.0, 0.96, 0.90), 0.28);
  let schlieren = obsidian + spectral * knifeEdge * 1.75 + rimHue * shock * 0.62;

  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let advUv = clamp(uv - velC.xy * 0.005, vec2f(0.001), vec2f(0.999));
  let prev = max(textureSample(prevFrame, samp, advUv).rgb, vec3f(0.0));
  let fresh = schlieren + plateCol * clamp(param(2u), 0.0, 0.18) * (0.3 + 0.7 * knifeEdge);
  // Smooth anti-flicker persistence keeps swirling thermal details vivid without frame-to-frame shimmer
  let rawCol = mix(prev * 0.94, fresh, 0.20);
  let peak = max(rawCol.r, max(rawCol.g, rawCol.b));
  let outCol = rawCol * (1.0 / (1.0 + peak * 0.36));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'elastic-turbulence',
    name: 'Viscoelastic Polymer Webs',
    description: 'Low-Reynolds-number elastic turbulence stretching luminous multi-color polymer threads along the fluid strain eigenvectors into taut, coiling spiderweb filaments.',
    usesFeedback: true,
    defaultParams: [1.18, 0.86, 0.20, 0.0],
    palette: ['#a5f2f3', '#e0119d', '#ffb300'],
    wgsl: /* wgsl */ `
fn polymerStream(p: vec2f, vel: vec2f, h: f32, t: f32) -> f32 {
  let q = p * 5.6 - vel * 2.6 + vec2f(sin(p.y * 4.3 + t * 0.45), cos(p.x * 3.9 - t * 0.38)) * 0.55;
  let w1 = sin(q.x * 1.65 + sin(q.y * 1.95 + h * 4.4) + t * 0.35);
  let w2 = cos(q.y * 2.35 - cos(q.x * 2.15 - h * 3.8) - t * 0.28);
  let w3 = sin((q.x + q.y) * 3.2 + w1 * 1.85 - w2 * 1.45);
  return w1 * 0.48 + w2 * 0.34 + w3 * 0.28;
}

fn cartridge(uv: vec2f) -> vec4f {
  let aspect = U.res.x / max(U.res.y, 1.0);
  let p = (uv - 0.5) * vec2f(aspect, 1.0);
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  // Anisotropic Oldroyd-B feedback stretching strictly along the velocity eigenvector
  let stretch = max(0.35, param(0u));
  let decay = clamp(param(1u), 0.55, 0.88);
  let advUv = clamp(uv - vel * (0.018 * stretch), vec2f(0.001), vec2f(0.999));
  let prev0 = textureSample(prevFrame, samp, advUv).rgb;
  let dir = normalize(vel + vec2f(1e-4, 0.0));
  let prevA = textureSample(prevFrame, samp, clamp(advUv + dir * px * 2.0, vec2f(0.001), vec2f(0.999))).rgb;
  let prevB = textureSample(prevFrame, samp, clamp(advUv - dir * px * 2.0, vec2f(0.001), vec2f(0.999))).rgb;
  let web = max(prev0 * 0.58 + (prevA + prevB) * 0.21, vec3f(0.0));

  // Crisp gossamer filaments braided by melodic & shear phase
  let musicShift = U.treble * 1.6 + U.mid * 0.9;
  let s1 = polymerStream(p, vel, field.w, U.time + musicShift * 0.25);
  let s2 = polymerStream(p * 1.52 + vec2f(0.7, -0.4), vel * 1.3, field.w + field.z * 0.45, U.time * 1.15 - musicShift * 0.2);
  let threadA = pow(max(0.0, 1.0 - abs(sin(s1 * 3.14159))), 7.5);
  let threadB = pow(max(0.0, 1.0 - abs(sin(s2 * 3.14159))), 9.5);
  let veil = pow(max(0.0, 1.0 - abs(sin(s1 * 3.14159))), 2.4) * 0.24;

  let strain = smoothstep(0.04, 0.82, abs(field.z) * 2.5 + length(vel) * 2.3 + length(field.xy) * 1.9);
  let filament = (threadA * 0.88 + threadB * 0.78 + veil) * (0.30 + 0.92 * strain);

  // Rich multi-hue strand color across all three look harmony colors + live dye tint
  let hueMixA = clamp(0.5 + 0.5 * sin(s1 * 2.4 + U.treble * 3.14), 0.0, 1.0);
  let hueMixB = clamp(0.5 + 0.5 * cos(s2 * 2.6 + length(vel) * 2.2), 0.0, 1.0);
  let strandCol = mix(mix(U.col0.rgb, U.col1.rgb, hueMixA), U.col2.rgb, hueMixB * 0.75);
  let richStrand = mix(strandCol, strandCol * 0.55 + dye * 0.85, 0.35);
  let hotCore = mix(U.col2.rgb, vec3f(1.0, 0.96, 0.92), 0.55) * (threadA * threadB * 2.1 + pow(threadA, 2.2) * 0.32) * (0.4 + 0.8 * strain);
  let velvetBg = vec3f(0.009, 0.006, 0.016) + dye * (0.14 + 0.20 * strain);
  let fresh = velvetBg + richStrand * filament * (1.28 + U.mid * 0.25 + U.bass * 0.18) + hotCore;

  let combined = mix(web * decay, fresh, 0.46);
  let peak = max(combined.r, max(combined.g, combined.b));
  let outCol = combined * (1.0 / (1.0 + peak * 0.32));
  return vec4f(mix(plateCol, outCol + plateCol * clamp(param(2u), 0.0, 0.35), clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'oobleck-fingers',
    name: 'Shear-Thickening Faraday Relief',
    description: 'Solver-coupled Wyart–Cates shear-thickening & Faraday standing relief: real rate-of-strain jamming fractures high-shear lobes into vivid sculptural canyons over obsidian liquid.',
    usesFeedback: true,
    defaultParams: [1.3, 0.75, 0.20, 0.0],
    palette: ['#ffb300', '#ff6f59', '#4b2dff'],
    wgsl: /* wgsl */ `
fn oobleckSolverHeight(uv: vec2f, stepUv: vec2f, drive: f32) -> f32 {
  let u0 = clamp(uv, vec2f(0.002), vec2f(0.998));
  let vC = textureSample(fluidVel, samp, u0).xy;
  let vR = textureSample(fluidVel, samp, clamp(u0 + vec2f(stepUv.x, 0.0), vec2f(0.002), vec2f(0.998))).xy;
  let vL = textureSample(fluidVel, samp, clamp(u0 - vec2f(stepUv.x, 0.0), vec2f(0.002), vec2f(0.998))).xy;
  let vU = textureSample(fluidVel, samp, clamp(u0 + vec2f(0.0, stepUv.y), vec2f(0.002), vec2f(0.998))).xy;
  let vD = textureSample(fluidVel, samp, clamp(u0 - vec2f(0.0, stepUv.y), vec2f(0.002), vec2f(0.998))).xy;
  let field = textureSample(fluidField, samp, u0);

  // High-activity rate-of-strain invariant γ̇ + Faraday standing waves + fluid surge -> sculpted oobleck fingers
  let dvdx = (vR - vL) * 0.5;
  let dvdy = (vU - vD) * 0.5;
  let sxx = dvdx.x;
  let syy = dvdy.y;
  let sxy = 0.5 * (dvdx.y + dvdy.x);
  let shearRate = sqrt(max(0.0, (sxx - syy) * (sxx - syy) + 4.0 * sxy * sxy)) + abs(dvdx.y - dvdy.x) * 0.55;
  let eta = sampleFaradayEta(u0);
  let oilH = sampleSurfaceH(u0) * 420.0;
  let faradayEnv = tanh(abs(eta) * 18.0);
  let meniscusGrad = tanh(length(field.xy) * 1.8);
  let speedDrive = tanh(length(vC) * 2.2);
  let r = (shearRate * 5.6 + speedDrive * 0.85 + faradayEnv * 1.25 + meniscusGrad * 0.92 + U.hit * 0.24) * drive;
  let r2 = r * r;
  let fJam = (r2 * r2) / (1.0 + r2 * r2);

  let ridge = clamp(fJam * (0.52 + 0.68 * faradayEnv + 0.42 * meniscusGrad) + tanh(abs(field.z) * 1.1) * 0.40 + clamp(oilH, 0.0, 0.55) * 0.38, 0.0, 1.25);
  return ridge * clamp(drive, 0.45, 1.55);
}

fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let stepUv = px * 1.6;
  let field = textureSample(fluidField, samp, uv);
  let vel = textureSample(fluidVel, samp, uv).xy;
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let prevSample = textureSample(prevFrame, samp, clamp(uv - vel * 0.004, vec2f(0.001), vec2f(0.999)));
  let prevH = prevSample.a;

  let drive = max(0.35, param(0u));
  let targetH = oobleckSolverHeight(uv, stepUv, drive);
  let h = mix(prevH * 0.80, targetH, 0.36 + U.hit * 0.12);

  // Crisp finite-difference surface normal of the jammed Faraday/strain heightfield
  let hR = oobleckSolverHeight(uv + vec2f(stepUv.x, 0.0), stepUv, drive);
  let hU = oobleckSolverHeight(uv + vec2f(0.0, stepUv.y), stepUv, drive);
  let slopeVec = vec2f((h - hR) * 20.0 + field.x * 1.7, (h - hU) * 20.0 + field.y * 1.7);
  let nrm = normalize(vec3f(slopeVec, 0.34));

  let keyDir = normalize(vec3f(0.56, 0.64, 0.52));
  let rimDir = normalize(vec3f(-0.74, -0.46, 0.48));
  let diff = max(0.0, dot(nrm, keyDir));
  let specKey = pow(max(0.0, dot(nrm, keyDir)), 24.0);
  let specRim = pow(max(0.0, dot(nrm, rimDir)), 8.0);
  let fresnel = pow(max(0.0, 1.0 - max(0.0, nrm.z)), 2.2);

  // Dramatic obsidian canyons with richly colored molten-bronze, coral & electric-violet Faraday ridges (zero washout)
  let relief = smoothstep(0.10, 0.68, h);
  let canyon = smoothstep(0.08, 0.58, length(slopeVec) * 0.52);
  let obsidianValley = vec3f(0.012, 0.010, 0.022) + U.col2.rgb * (0.09 + 0.14 * (1.0 - relief)) + dye * 0.14;
  let ridgeHue = mix(U.col0.rgb, U.col1.rgb, clamp(canyon * 0.75 + 0.25 * sin(h * 4.5 + U.time * 0.3), 0.0, 1.0));
  let sculptedBody = obsidianValley * (0.55 + relief * 0.9) + ridgeHue * (pow(diff, 2.0) * relief * (0.35 + canyon * 0.85));
  let rimGlow = mix(U.col1.rgb, U.col2.rgb, 0.42) * (specRim * 1.35 * (0.3 + relief) + fresnel * (0.20 + relief * 0.95));
  let chromeGlint = mix(U.col0.rgb, vec3f(1.0, 0.96, 0.90), 0.55) * (specKey * 1.75 * (0.25 + relief) + pow(fresnel, 3.0) * 0.34);
  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let freshCol = sculptedBody + rimGlow + chromeGlint + plateCol * clamp(param(2u), 0.0, 0.22);
  let smoothed = mix(prevSample.rgb * 0.84, freshCol, 0.44);
  let peak = max(smoothed.r, max(smoothed.g, smoothed.b));
  let outCol = smoothed * (1.0 / (1.0 + peak * 0.38));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), h);
}
`,
  },
  {
    id: 'active-nematics',
    name: 'Active Nematic Liquid Crystal',
    description: 'Solver-coupled 2D Beris–Edwards Q-tensor Schlieren microscopy: velvety black 4-brush extinction crosses, globally vibrant Michel–Lévy birefringent domains, and live ±1/2 topological defects.',
    usesFeedback: true,
    defaultParams: [1.15, 2.8, 0.16, 0.0],
    palette: ['#4b2dff', '#ffb300', '#ff007f'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let aspect = U.res.x / max(U.res.y, 1.0);
  let p = (uv - 0.5) * vec2f(aspect, 1.0);
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let t = U.time;

  var qx: f32 = 0.0;
  var qy: f32 = 0.0;
  var order: f32 = 0.0;
  var qCharge: f32 = 0.0;

  if ((u32(U.flags) & 32u) != 0u) {
    let qData = sampleNematicQ(uv);
    qx = qData.x + vel.x * 0.20 + field.x * 0.14;
    qy = qData.y + vel.y * 0.20 + field.y * 0.14;
    order = clamp(max(qData.z, length(vec2f(qx, qy))) * 2.05 * max(0.35, param(0u)), 0.0, 1.55);
    qCharge = qData.w;
  } else {
    let w = p * 3.2 - vel * 1.35 + field.xy * 0.55;
    let a1 = sin(w.x * 1.3 + cos(w.y * 1.4 - t * 0.22)) + 0.5 * cos((w.x - w.y) * 2.1 + t * 0.18);
    let a2 = cos(w.y * 1.5 - sin(w.x * 1.2 + t * 0.19)) + 0.5 * sin((w.x + w.y) * 2.0 - t * 0.15);
    qx = a1 * 0.65 + vel.x * 2.4 + field.x * 1.8;
    qy = a2 * 0.65 + vel.y * 2.4 + field.y * 1.8;
    order = clamp(length(vec2f(qx, qy)) * max(0.3, param(0u)), 0.0, 1.55);
  }
  let theta = 0.5 * atan2(qy, qx);

  // Crossed-polarizer transmittance: sin²(2θ - φ) produces velvety 4-brush Schlieren crosses
  let polAngle = t * 0.09;
  let brushes = sin(2.0 * theta - polAngle);
  let extinct = brushes * brushes;

  // Globally vivid Michel–Lévy multi-order birefringent spectrum across the whole plate
  let oilPhase = sampleOilPhase(uv);
  let spatialPhase = (p.x * 1.4 + p.y * 1.1) * 0.85 + dot(dye, vec3f(0.8, 1.3, 1.7)) * 1.25;
  let retard = (order * 1.95 + tanh(field.w) * 1.85 + oilPhase * 0.85 + spatialPhase + U.mid * 0.22) * clamp(param(1u), 1.0, 3.2);
  let biref = vec3f(
    0.5 + 0.5 * cos(retard),
    0.5 + 0.5 * cos(retard - 2.094),
    0.5 + 0.5 * cos(retard - 4.188)
  );
  let harmonyMix = mix(mix(U.col0.rgb, U.col1.rgb, 0.5 + 0.5 * sin(retard * 0.55)), U.col2.rgb, 0.5 + 0.5 * cos(retard * 0.45));
  let richBiref = mix(biref * 1.18, harmonyMix * 1.15, 0.34);

  // Highlight motile +1/2 comet defects in warm amber-gold and -1/2 trefoils in cool electric sapphire
  let plusCore = smoothstep(0.18, 0.52, qCharge);
  let minusCore = smoothstep(0.18, 0.52, -qCharge);
  let defectCore = exp(-order * 5.5) * (0.36 + 0.18 * U.hit);
  let defectGlow = U.col1.rgb * (defectCore * 0.45 + plusCore * (0.85 + 0.20 * U.hit))
    + U.col0.rgb * (minusCore * (0.78 + 0.18 * U.hit));

  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let fresh = richBiref * extinct * (0.24 + 0.92 * smoothstep(0.06, 0.95, order)) + defectGlow + plateCol * clamp(param(2u), 0.0, 0.24);
  // Smooth anti-flicker temporal blend preserves global color vibrancy without defect strobing
  let prev = textureSample(prevFrame, samp, clamp(uv - vel * 0.005, vec2f(0.001), vec2f(0.999))).rgb;
  let rawCol = mix(prev * 0.86, fresh, 0.45);
  let peak = max(rawCol.r, max(rawCol.g, rawCol.b));
  let outCol = rawCol * (1.0 / (1.0 + peak * 0.30));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'cholesteric-opal',
    name: 'Cholesteric Liquid-Opal Mirror',
    description: 'Helical Bragg-reflective liquid crystal flashing dazzling Australian black-opal iridescence (emerald, electric violet, cyan, magenta and molten gold) across oil menisci and shear waves.',
    usesFeedback: true,
    defaultParams: [1.18, 0.92, 0.26, 0.0],
    palette: ['#00a99d', '#8a2be2', '#ffb300'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let s = px * 2.4;
  let uvR = clamp(uv + vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999));
  let uvL = clamp(uv - vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999));
  let uvU = clamp(uv + vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999));
  let uvD = clamp(uv - vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999));
  // 5-tap spatial low-pass eliminates grid-scale Nyquist velocity/gradient chatter on thick-viscosity impulses
  let vel = (textureSample(fluidVel, samp, uv).xy * 2.0
    + textureSample(fluidVel, samp, uvR).xy
    + textureSample(fluidVel, samp, uvL).xy
    + textureSample(fluidVel, samp, uvU).xy
    + textureSample(fluidVel, samp, uvD).xy) / 6.0;
  let field = (textureSample(fluidField, samp, uv) * 2.0
    + textureSample(fluidField, samp, uvR)
    + textureSample(fluidField, samp, uvL)
    + textureSample(fluidField, samp, uvU)
    + textureSample(fluidField, samp, uvD)) / 6.0;
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  // Taper solver boundary-wall artifacts near the dish rim so the circular wall never lights up or chatters
  let rimDist = length(uv - vec2f(0.5));
  let rimMask = smoothstep(0.495, 0.39, rimDist);

  // Bragg wavelength λ = n · P · cos(θ) shifted smoothly by local shear & meniscus tilt
  let speed = tanh(length(vel) * 1.35) * rimMask;
  let slope = tanh(length(field.xy) * 0.95) * rimMask;
  let vort = tanh(abs(field.z) * 1.05) * rimMask;
  let dyeEnergy = tanh(length(dye) * 1.45);
  let dyeShift = dot(dye, vec3f(0.35, 0.65, 0.95));
  let tilt = clamp(slope * 0.80, 0.0, 0.76);
  let cosTheta = sqrt(max(0.24, 1.0 - tilt * tilt));
  let pitch = (0.58 - speed * 0.24 * clamp(param(0u), 0.4, 1.8) + tanh(field.w) * 0.28 + dyeShift * 0.26) * cosTheta;

  // Narrow-band Australian black-opal Bragg fire: sharp spectral peaks keep emerald, cyan, violet, magenta & gold pure (no olive mud)
  let phase = pitch * 4.6 * clamp(param(1u), 0.5, 1.4) + U.time * 0.12;
  let w0 = pow(0.5 + 0.5 * cos(phase), 3.0);
  let w1 = pow(0.5 + 0.5 * cos(phase + 2.094), 3.0);
  let w2 = pow(0.5 + 0.5 * cos(phase + 4.188), 3.0);
  let harmonicOpal = U.col0.rgb * w0 * 1.55 + U.col1.rgb * w1 * 1.65 + U.col2.rgb * w2 * 1.50;
  let specRain = vec3f(
    pow(0.5 + 0.5 * cos(phase * 1.15), 2.4),
    pow(0.5 + 0.5 * cos(phase * 1.15 - 2.094), 2.4),
    pow(0.5 + 0.5 * cos(phase * 1.15 - 4.188), 2.4)
  );
  let opal = mix(harmonicOpal, specRain * 1.55, 0.28);

  // True Australian Black Opal: deep obsidian troughs with vivid jewel Bragg fire across shear curls & dye plumes
  let fireMask = smoothstep(0.16, 0.76, slope * 1.10 + vort * 0.95 + speed * 0.72 + dyeEnergy * 0.52 + abs(tanh(field.w)) * 0.28) * rimMask;
  let shearRidge = pow(clamp(vort * 1.10 + slope * 0.95, 0.0, 1.0), 2.3) * rimMask;
  let obsidian = vec3f(0.006, 0.008, 0.020);
  let fire = obsidian + opal * (0.02 + 1.80 * fireMask) + mix(U.col0.rgb, U.col2.rgb, 0.5 + 0.5 * sin(phase)) * shearRidge * (0.58 + 0.14 * U.level);

  let advUv = clamp(uv - vel * 0.003, vec2f(0.001), vec2f(0.999));
  let prevC = textureSample(prevFrame, samp, advUv).rgb;
  let prev1 = textureSample(prevFrame, samp, clamp(advUv + vec2f(px.x * 1.8, 0.0), vec2f(0.001), vec2f(0.999))).rgb;
  let prev2 = textureSample(prevFrame, samp, clamp(advUv - vec2f(px.x * 1.8, 0.0), vec2f(0.001), vec2f(0.999))).rgb;
  let prev3 = textureSample(prevFrame, samp, clamp(advUv + vec2f(0.0, px.y * 1.8), vec2f(0.001), vec2f(0.999))).rgb;
  let prev4 = textureSample(prevFrame, samp, clamp(advUv - vec2f(0.0, px.y * 1.8), vec2f(0.001), vec2f(0.999))).rgb;
  let prev = max(prevC * 0.60 + (prev1 + prev2 + prev3 + prev4) * 0.10, vec3f(0.0));
  let safePlate = min(plateCol, vec3f(1.0)) * rimMask;
  let fresh = fire + safePlate * clamp(param(2u), 0.0, 0.22) * (0.35 + 0.65 * fireMask);
  // Silky anti-flicker temporal mix preserves crisp jewel colors while eliminating Bragg band strobing
  let rawCol = mix(prev * 0.94, fresh, 0.13);
  let peak = max(rawCol.r, max(rawCol.g, rawCol.b));
  let outCol = rawCol * (1.0 / (1.0 + peak * 0.34));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  // ── Part 2: Frontier / Unsolved Liquid Physics (PLAN 34a-12) ──────────
  {
    id: 'pilot-wave',
    name: 'Pilot-Wave Quantum Walkers',
    description: 'Solver-coupled Couder–Bush hydrodynamic quantum corrals: live FaradayPlate standing waves (η) bend across oil–water boundaries into vivid jewel caustics and luminous walker droplets.',
    usesFeedback: true,
    defaultParams: [1.25, 0.82, 0.26, 0.0],
    palette: ['#a5f2f3', '#ffb300', '#e0119d'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let s = px * 1.6;
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  let drive = clamp(param(0u), 0.40, 2.2);
  let memDecay = clamp(param(1u), 0.55, 0.90);

  // Live FaradayPlate standing-wave height η(x,y) + crisp high-resolution gradient & Laplacian caustics
  let eC = sampleFaradayEta(uv);
  let eR = sampleFaradayEta(uv + vec2f(s.x, 0.0));
  let eL = sampleFaradayEta(uv - vec2f(s.x, 0.0));
  let eU = sampleFaradayEta(uv + vec2f(0.0, s.y));
  let eD = sampleFaradayEta(uv - vec2f(0.0, s.y));
  let etaGrad = vec2f(eR - eL, eU - eD) * 0.5;
  let etaLap = (eR + eL + eU + eD) - 4.0 * eC;

  // Live oil-water emulsion boundary (SurfaceHeight + mix.r) acts as the deformable quantum corral wall
  let oilPhase = sampleOilPhase(uv);
  let oilH = sampleSurfaceH(uv) * 520.0;
  let oilR = sampleOilPhase(uv + vec2f(s.x, 0.0));
  let oilL = sampleOilPhase(uv - vec2f(s.x, 0.0));
  let oilU = sampleOilPhase(uv + vec2f(0.0, s.y));
  let oilD = sampleOilPhase(uv - vec2f(0.0, s.y));
  let wallGrad = vec2f(oilR - oilL, oilU - oilD) * 0.5 + field.xy * 0.85;
  let corralWall = smoothstep(0.02, 0.30, length(wallGrad) + abs(field.z) * 1.9);

  // Smooth positive Faraday energy envelope (zero subharmonic strobe) with crisp bright caustics
  let etaEnv = tanh(abs(eC) * 20.0);
  let etaSlope = tanh(length(etaGrad) * 34.0);
  let etaCurv = tanh(abs(etaLap) * 44.0);
  let waveSig = etaEnv * drive + tanh(field.w) * 0.85 + (oilH - 0.32) * 0.55;
  let caust = pow(clamp((etaCurv * 1.15 + etaSlope * 1.1 + tanh(abs(field.z) * 1.5) * 0.95 + tanh(length(vel) * 1.3) * 0.72) * drive * 0.72, 0.0, 1.5), 1.25);

  // Sharp refractive bouncing walker droplets & luminous interference ripples
  let peakRaw = etaCurv * smoothstep(0.04, 0.40, etaEnv * drive + length(vel) * 0.75 + oilPhase * 0.50);
  let walkerCore = smoothstep(0.34, 0.92, peakRaw + pow(clamp(oilH * (1.0 - corralWall * 0.45), 0.0, 1.0), 1.5) * 0.78);
  let walkerHalo = smoothstep(0.12, 0.52, peakRaw + corralWall * 0.48) * (1.0 - walkerCore * 0.6);

  let advUv = clamp(uv - vel * 0.007, vec2f(0.001), vec2f(0.999));
  let prev = textureSample(prevFrame, samp, advUv).rgb;

  let deep = vec3f(0.010, 0.016, 0.045) + U.col2.rgb * (0.14 + 0.22 * oilPhase) + dye * 0.28;
  let waveTint = mix(U.col0.rgb, U.col1.rgb, clamp(0.35 + 0.60 * tanh(waveSig * 1.5), 0.0, 1.0));
  let corralTint = mix(U.col1.rgb, U.col2.rgb, 0.5 + 0.5 * sin(waveSig * 3.0 + U.time * 0.4));
  let corralCaustic = corralTint * corralWall * (0.58 + 0.95 * caust + 0.24 * U.hit);
  let walkers = vec3f(1.0, 0.98, 0.92) * walkerCore * (1.45 + 0.25 * U.hit) + U.col0.rgb * walkerHalo * 0.98;
  let fresh = deep + waveTint * (caust * 1.05 + etaEnv * 0.68) + corralCaustic + walkers;
  let smoothed = mix(prev * (0.76 + 0.12 * memDecay), fresh, 0.44);
  let rawCol = max(smoothed, plateCol * clamp(param(2u), 0.0, 0.36));
  let peak = max(rawCol.r, max(rawCol.g, rawCol.b));
  let outCol = rawCol * (1.0 / (1.0 + peak * 0.34));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'odd-viscosity',
    name: 'Odd-Viscosity Edge Waves',
    description: 'Chiral active fluid with skew-symmetric odd viscosity (ν_o ∇²u⊥): strictly unidirectional jewel topological waves glide one-way around every fluid boundary.',
    usesFeedback: true,
    defaultParams: [1.3, 0.85, 0.20, 0.0],
    palette: ['#39ff14', '#ffb300', '#00a99d'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let s = px * 2.0;
  let vC = textureSample(fluidVel, samp, uv).xy;
  let vR = textureSample(fluidVel, samp, clamp(uv + vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let vL = textureSample(fluidVel, samp, clamp(uv - vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let vU = textureSample(fluidVel, samp, clamp(uv + vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).xy;
  let vD = textureSample(fluidVel, samp, clamp(uv - vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).xy;

  let fC = textureSample(fluidField, samp, uv);
  let fR = textureSample(fluidField, samp, clamp(uv + vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999)));
  let fL = textureSample(fluidField, samp, clamp(uv - vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999)));
  let fU = textureSample(fluidField, samp, clamp(uv + vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999)));
  let fD = textureSample(fluidField, samp, clamp(uv - vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999)));

  let dR = length(textureSample(fluidDye, samp, clamp(uv + vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).rgb);
  let dL = length(textureSample(fluidDye, samp, clamp(uv - vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).rgb);
  let dU = length(textureSample(fluidDye, samp, clamp(uv + vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).rgb);
  let dD = length(textureSample(fluidDye, samp, clamp(uv - vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).rgb);
  let dyeC = textureSample(fluidDye, samp, uv).rgb;
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  let lapV = (vR + vL + vU + vD) - 4.0 * vC;
  let oddForce = vec2f(-lapV.y, lapV.x) * (20.0 * max(0.3, param(0u)));

  let gradN = vec2f(dR - dL, dU - dD) * 2.6
    + vec2f(fR.w - fL.w, fU.w - fD.w) * 5.2
    + fC.xy * 1.85
    + vec2f(vR.x - vL.x, vU.y - vD.y) * 2.1;
  let gradNorm = tanh(length(gradN) * 0.62);
  let speed = tanh(length(vC) * 1.6);
  let vort = tanh(abs(fC.z) * 1.1);
  let edgeBand = smoothstep(0.18, 0.68, gradNorm + vort * 0.58 + tanh(length(oddForce) * 0.28) * 0.38);
  let rimCore = pow(smoothstep(0.36, 0.84, gradNorm * 1.1 + vort * 0.72), 1.65);
  let tangent = normalize(vec2f(-gradN.y, gradN.x) + vec2f(1e-4, 0.0));

  let chiralShift = tangent * (0.008 * edgeBand * clamp(param(0u), 0.4, 1.6)) + vC * 0.008;
  let prevChiral = textureSample(prevFrame, samp, clamp(uv - chiralShift, vec2f(0.001), vec2f(0.999))).rgb;

  let ang = atan2(gradN.y, gradN.x);
  let arcCoord = ang * 4.5 + length(dyeC) * 5.5 + tanh(fC.w) * 6.5 - U.time * 3.8;
  let chiralCrest = pow(0.5 + 0.5 * sin(arcCoord + speed * 3.4), 2.2);
  let secondaryWave = pow(0.5 + 0.5 * sin(arcCoord * 2.0 - U.time * 1.8), 3.0);
  let innerSwirl = smoothstep(0.08, 0.72, speed * 1.2 + length(dyeC) * 0.45);

  let obsidian = vec3f(0.006, 0.014, 0.024) + U.col2.rgb * (0.07 + 0.14 * innerSwirl) + dyeC * 0.16;
  let primaryEdge = mix(U.col0.rgb, U.col2.rgb, 0.30 * secondaryWave) * (edgeBand * (0.45 + 0.95 * chiralCrest));
  let goldRim = U.col1.rgb * (rimCore * (chiralCrest * 1.25 + secondaryWave * 0.75) * (0.95 + 0.28 * U.hit));
  let specEdge = vec3f(0.96, 0.99, 0.95) * pow(rimCore * chiralCrest, 2.2) * 0.62;

  let decay = clamp(param(1u), 0.50, 0.82);
  let fresh = obsidian + primaryEdge + goldRim + specEdge;
  let rawCol = mix(prevChiral * decay, fresh, 0.52) + plateCol * clamp(param(2u), 0.0, 0.22);
  let peak = max(rawCol.r, max(rawCol.g, rawCol.b));
  let outCol = rawCol * (1.0 / (1.0 + peak * 0.38));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'contact-pearls',
    name: 'Contact-Line Pinning & Pearling',
    description: 'Solver-coupled De Gennes wetting hysteresis & Plateau–Rayleigh pearling: live SurfaceHeight oil domes refract dichroic jewel colors with razor-sharp chromatic prism dispersion.',
    usesFeedback: true,
    defaultParams: [1.18, 0.82, 0.28, 0.0],
    palette: ['#a5f2f3', '#e0119d', '#ffb300'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let s = px * 1.75;
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let hyster = clamp(param(0u), 0.35, 2.2);

  let hC = max(sampleSurfaceH(uv) * 520.0, field.w * 0.85);
  let hR = max(sampleSurfaceH(uv + vec2f(s.x, 0.0)) * 520.0, textureSample(fluidField, samp, clamp(uv + vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).w * 0.85);
  let hL = max(sampleSurfaceH(uv - vec2f(s.x, 0.0)) * 520.0, textureSample(fluidField, samp, clamp(uv - vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).w * 0.85);
  let hU = max(sampleSurfaceH(uv + vec2f(0.0, s.y)) * 520.0, textureSample(fluidField, samp, clamp(uv + vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).w * 0.85);
  let hD = max(sampleSurfaceH(uv - vec2f(0.0, s.y)) * 520.0, textureSample(fluidField, samp, clamp(uv - vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).w * 0.85);

  let oilPhase = sampleOilPhase(uv);
  let gradH = vec2f(hR - hL, hU - hD) * 0.5;
  let lapH = (hR + hL + hU + hD) - 4.0 * hC;

  let contactDot = dot(vel, -gradH);
  let recedingPin = smoothstep(0.0, 0.14, -contactDot * 4.5 + max(0.0, lapH) * 2.5);
  let inside = smoothstep(0.05, 0.30, max(hC, oilPhase * 0.94));
  let slopeVec = gradH * (8.5 * hyster) + field.xy * (1.5 * hyster);
  let slopeLen = min(0.96, length(slopeVec));
  let domeZ = sqrt(max(0.05, 1.0 - slopeLen * slopeLen));
  let domeNrm = normalize(vec3f(-slopeVec, domeZ));

  let prevA = textureSample(prevFrame, samp, clamp(uv - vel * 0.006, vec2f(0.001), vec2f(0.999))).a;
  let wetTrail = clamp(max(inside, prevA * clamp(param(1u), 0.55, 0.88) * 0.90), 0.0, 1.0);

  // Vivid Cauchy prism RGB refraction through each live capillary pearl
  let disp = domeNrm.xy * (0.052 * inside * hyster);
  let refrR = textureSample(plateTex, samp, clamp(uv - disp * 1.32, vec2f(0.001), vec2f(0.999))).r;
  let refrG = textureSample(plateTex, samp, clamp(uv - disp * 1.00, vec2f(0.001), vec2f(0.999))).g;
  let refrB = textureSample(plateTex, samp, clamp(uv - disp * 0.68, vec2f(0.001), vec2f(0.999))).b;
  let refracted = vec3f(refrR, refrG, refrB);

  let keyDir = normalize(vec3f(-0.46, 0.58, 0.67));
  let rimDir = normalize(vec3f(0.56, -0.56, 0.61));
  let specKey = pow(max(0.0, dot(domeNrm, keyDir)), 40.0) * inside;
  let specSub = pow(max(0.0, dot(domeNrm, keyDir)), 7.0) * inside;
  let caustic = pow(max(0.0, dot(domeNrm, rimDir)), 3.5) * smoothstep(0.08, 0.76, slopeLen) * inside;
  let fresnel = pow(max(0.0, 1.0 - max(0.0, domeNrm.z)), 2.0) * inside;
  let meniscusRim = smoothstep(0.12, 0.65, abs(field.z) * 1.9 + slopeLen * 0.95) * inside;

  // Dichroic jewel iridescence across pearl curvature
  let iridPhase = slopeLen * 5.2 + oilPhase * 2.4 + U.time * 0.16;
  let iridCol = mix(mix(U.col0.rgb, U.col1.rgb, 0.5 + 0.5 * sin(iridPhase)), U.col2.rgb, 0.5 + 0.5 * cos(iridPhase * 0.8 + recedingPin * 2.2));
  let glassSheet = vec3f(0.010, 0.015, 0.032) + plateCol * (0.28 + 0.14 * wetTrail) + dye * (0.16 + 0.14 * wetTrail);
  let pearlFill = refracted * (0.70 + 0.45 * domeZ) + dye * (0.38 * domeZ)
    + iridCol * (0.22 + specSub * 0.58 + caustic * 1.25 + fresnel * 0.95);
  let glint = mix(U.col0.rgb, vec3f(1.0, 0.99, 0.97), 0.62) * (specKey * 1.65 + meniscusRim * (0.34 + 0.22 * recedingPin));

  let composed = mix(glassSheet, pearlFill, inside) + glint;
  let peak = max(composed.r, max(composed.g, composed.b));
  let outCol = composed * (1.0 / (1.0 + peak * 0.36));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), wetTrail);
}
`,
  },
  {
    id: 'sonoluminescence',
    name: 'Sonoluminescence & Cavitation',
    description: 'Solver-coupled acoustic cavitation: live Faraday standing waves and vortex low-pressure cores weave Bjerknes microbubble trees that collapse in multi-spectral UV-cyan, magenta & gold shockwaves.',
    usesFeedback: true,
    defaultParams: [1.25, 0.84, 0.18, 0.0],
    palette: ['#a5f2f3', '#e0119d', '#4b2dff'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let s = px * 1.8;
  let vC = textureSample(fluidVel, samp, uv).xy;
  let vR = textureSample(fluidVel, samp, clamp(uv + vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let vL = textureSample(fluidVel, samp, clamp(uv - vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let vU = textureSample(fluidVel, samp, clamp(uv + vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).xy;
  let vD = textureSample(fluidVel, samp, clamp(uv - vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).xy;
  let field = textureSample(fluidField, samp, uv);
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  let eC = sampleFaradayEta(uv);
  let eR = sampleFaradayEta(uv + vec2f(s.x, 0.0));
  let eL = sampleFaradayEta(uv - vec2f(s.x, 0.0));
  let eU = sampleFaradayEta(uv + vec2f(0.0, s.y));
  let eD = sampleFaradayEta(uv - vec2f(0.0, s.y));
  let etaGrad = vec2f(eR - eL, eU - eD) * 0.5;
  let etaLap = (eR + eL + eU + eD) - 4.0 * eC;

  let rad = length((uv - 0.5) * vec2f(U.res.x / max(U.res.y, 1.0), 1.0));
  let fftLow = textureSample(audioTex, samp, vec2f(clamp(rad * 0.45, 0.02, 0.35), 0.25)).r;
  let gain = clamp(param(0u), 0.35, 2.0);

  let vort = (vR.y - vL.y) - (vU.x - vD.x);
  let conv = -((vR.x - vL.x) + (vU.y - vD.y));
  let etaEnv = tanh(abs(eC) * 16.0);
  let etaGradEnv = tanh(length(etaGrad) * 22.0);
  let etaLapEnv = tanh(abs(etaLap) * 30.0);
  let shearStr = abs(vort) * 3.8 + max(0.0, conv) * 4.0 + etaGradEnv * 1.05;

  let ridgeA = smoothstep(0.10, 0.74, shearStr * gain);
  let ridgeB = pow(clamp(etaLapEnv * 1.05 + tanh(abs(field.z) * 1.6) * 0.80, 0.0, 1.3), 1.75);
  let tree = (ridgeA * 0.82 + ridgeB * 0.72) * (0.45 + 0.45 * U.bass + tanh(length(vC)) * 0.90);
  let standing = pow(clamp(etaEnv * 1.0 + tanh(abs(field.w) * 0.4) * 0.42, 0.0, 1.15), 1.9) * (0.30 + 0.35 * U.mid);

  let collapseDrive = clamp((0.50 + U.bass * 0.42 + U.hit * 0.45 + fftLow * 0.14) * gain, 0.32, 1.50);
  let corePot = clamp((abs(vort) * 3.0 + etaEnv * 1.15 + max(0.0, conv) * 2.4) * gain, 0.0, 1.85);
  let starCore = pow(smoothstep(0.52, 1.34, corePot), 2.4) * 2.1 * collapseDrive;
  let starHalo = pow(smoothstep(0.22, 1.05, corePot), 1.5) * 0.82 * collapseDrive;
  let shockRing = pow(clamp(etaLapEnv * smoothstep(0.08, 0.52, etaEnv + length(vC)), 0.0, 1.25), 1.7) * collapseDrive;

  let prev = textureSample(prevFrame, samp, clamp(uv - vC * 0.007, vec2f(0.001), vec2f(0.999))).rgb;
  let decay = clamp(param(1u), 0.55, 0.86);

  // Rich cosmic plasma palette: abyssal indigo, electric cyan, magenta shockwaves & gold-white plasma cores
  let abyss = vec3f(0.006, 0.008, 0.028) + U.col2.rgb * (0.08 + 0.24 * standing) + dye * 0.14;
  let cyanPlasma = U.col0.rgb;
  let magentaShock = U.col1.rgb;
  let filaments = cyanPlasma * (tree * 1.22 + shockRing * 0.55)
    + magentaShock * (ridgeB * 0.92 + shockRing * 0.95)
    + U.col2.rgb * (ridgeA * 0.45);
  let starLight = mix(cyanPlasma, magentaShock, 0.38) * starHalo * 1.15 + vec3f(1.0, 0.97, 0.92) * starCore * 1.35;

  let fresh = abyss + filaments + starLight;
  let rawCol = mix(prev * (0.76 + 0.14 * decay), fresh, 0.36) + plateCol * clamp(param(2u), 0.0, 0.18);
  let peak = max(rawCol.r, max(rawCol.g, rawCol.b));
  let outCol = rawCol * (1.0 / (1.0 + peak * 0.36));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
];

export function findBuiltInPhysicsCartridge(id: string): BuiltInPhysicsCartridge | undefined {
  return BUILTIN_PHYSICS_CARTRIDGES.find((c) => c.id === id);
}
