/**
 * Part 1 Proven Liquid Physics — WebGPU Solver-Driven Cartridges (PLAN 34a-10).
 *
 * All six shaders run directly inside `WebGPUCartridgePass` on top of the live
 * Hele-Shaw fluid solver's GPU textures (`plateTex`, `fluidVel`, `fluidDye`,
 * `fluidField`, `prevFrame`, `noiseTex`) and inherit ChromaGlass's Kodak film
 * stocks, projector dimmer, Night Lamp glass, flash guard, and keystone output.
 *
 *   1. `rheoscopic-mica`   — Kalliroscope / Jeffery-orbit anisotropic mica platelet alignment
 *   2. `schlieren-optics`  — Color-grid knife-edge Schlieren & shadowgraph refractive-gradient optics
 *   3. `elastic-turbulence`— Viscoelastic polymer strain-eigenvector stretching webs & snapping filaments
 *   4. `oobleck-fingers`   — Shear-thickening non-Newtonian Faraday standing ridge relief
 *   5. `active-nematics`   — Crossed-polarizer 4-brush Schlieren extinction & topological defect field
 *   6. `cholesteric-opal`  — Helical Bragg structural-color mirror shifting under local shear stress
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
    description: 'Anisotropic microscopic guanine/mica platelets aligned along the live fluid strain tensor (∇u), turning laminar swirls and vortices into liquid silver and champagne-gold silk.',
    usesFeedback: true,
    defaultParams: [0.85, 0.72, 0.35, 0.25],
    palette: ['#e8d4a2', '#b8c4d4', '#5b4b38'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let stepUv = px * 2.5;
  let vC = textureSample(fluidVel, samp, uv).xy;
  let vR = textureSample(fluidVel, samp, clamp(uv + vec2f(stepUv.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let vL = textureSample(fluidVel, samp, clamp(uv - vec2f(stepUv.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let vU = textureSample(fluidVel, samp, clamp(uv + vec2f(0.0, stepUv.y), vec2f(0.001), vec2f(0.999))).xy;
  let vD = textureSample(fluidVel, samp, clamp(uv - vec2f(0.0, stepUv.y), vec2f(0.001), vec2f(0.999))).xy;

  // Rate-of-strain tensor components (Jeffery-orbit platelet alignment)
  let dvdx = (vR - vL) * 0.5;
  let dvdy = (vU - vD) * 0.5;
  let sxx = dvdx.x;
  let syy = dvdy.y;
  let sxy = 0.5 * (dvdx.y + dvdy.x);
  let vort = dvdx.y - dvdy.x;
  let shearMag = sqrt(max(0.0, (sxx - syy) * (sxx - syy) + 4.0 * sxy * sxy)) + abs(vort) * 0.55;

  // Principal strain angle drives platelet tilt relative to smooth directional studio rim lamp
  let theta = 0.5 * atan2(2.0 * sxy, sxx - syy + 1e-5);
  let lampAng = U.time * 0.14;
  let shearNorm = tanh(shearMag * 3.2);
  let nrm = normalize(vec3f(cos(theta) * (0.38 + shearNorm * 1.15), sin(theta) * (0.38 + shearNorm * 1.15), 1.0));
  let lightDir = normalize(vec3f(cos(lampAng) * 0.72, sin(lampAng) * 0.72, 0.68));
  let spec = pow(max(0.0, dot(nrm, lightDir)), 7.0);
  let silk = pow(abs(sin(theta - lampAng + tanh(length(vC) * 1.8) * 2.2)), 2.4);

  // Soft pearlescent mica shimmer advected smoothly with fluid velocity
  let grainUv = uv * 3.2 - vC * 0.08 + vec2f(U.time * 0.01, -U.time * 0.008);
  let sparkle = textureSample(noiseTex, repeatSamp, grainUv).r;
  let micro = smoothstep(0.58, 0.96, sparkle) * (0.14 + shearNorm * 0.34);

  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let prev = textureSample(prevFrame, samp, clamp(uv - vC * 0.009, vec2f(0.001), vec2f(0.999))).rgb;

  // Deep slate-obsidian calm regions with silky silver and champagne-gold shear bands
  let sheen = clamp(shearNorm * 1.05 + tanh(length(vC) * 1.1) * 0.55, 0.0, 1.25);
  let darkSlate = vec3f(0.018, 0.022, 0.032) + U.col2.rgb * 0.08;
  let metallic = darkSlate + mix(U.col2.rgb * 0.26, U.col1.rgb, silk) * (0.12 + sheen * 0.72)
    + U.col0.rgb * (spec * (0.32 + sheen * 0.55) + micro * 0.35);
  let tinted = mix(metallic, metallic * (0.58 + dye * 1.05), clamp(param(2u), 0.0, 1.0));
  let rawCol = mix(prev * 0.92, tinted + plateCol * clamp(param(3u), 0.0, 0.35), 0.34);
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.32);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'schlieren-optics',
    name: 'Color-Grid Schlieren Optics',
    description: 'Virtual knife-edge & color-grid focal-plane filter turning invisible refractive-index gradients (∇n from surface height, velocity heat, and pressure) into luminous blown-glass ribbons.',
    usesFeedback: true,
    defaultParams: [1.35, 0.6, 0.25, 0.0],
    palette: ['#f59e0b', '#38bdf8', '#ec4899'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let fieldC = textureSample(fluidField, samp, uv);
  let velC = textureSample(fluidVel, samp, uv);
  let fR = textureSample(fluidField, samp, clamp(uv + vec2f(px.x * 2.0, 0.0), vec2f(0.001), vec2f(0.999)));
  let fL = textureSample(fluidField, samp, clamp(uv - vec2f(px.x * 2.0, 0.0), vec2f(0.001), vec2f(0.999)));
  let fU = textureSample(fluidField, samp, clamp(uv + vec2f(0.0, px.y * 2.0), vec2f(0.001), vec2f(0.999)));
  let fD = textureSample(fluidField, samp, clamp(uv - vec2f(0.0, px.y * 2.0), vec2f(0.001), vec2f(0.999)));

  // Optical ray deflection proportional to refractive-index gradient ∇n (bounded by finite slit aperture)
  let gain = clamp(param(0u), 0.35, 2.0);
  let dH = vec2f(fR.w - fL.w, fU.w - fD.w);
  let grad = (fieldC.xy * 0.65 + dH * 1.65 + velC.xy * 0.75) * gain;
  let deflRaw = length(grad);
  let defl = tanh(deflRaw * 0.55);
  let ang = atan2(grad.y, grad.x);

  // Dark-field color-grid filter at focal plane (amber / cyan / magenta spectral bands)
  let c0 = U.col0.rgb * pow(max(0.0, cos(ang - 0.3)), 1.4);
  let c1 = U.col1.rgb * pow(max(0.0, cos(ang - 2.4)), 1.4);
  let c2 = U.col2.rgb * pow(max(0.0, cos(ang + 1.9)), 1.4);
  let spectral = (c0 + c1 + c2) * (0.65 + 0.35 * sin(defl * 5.2 - U.time * 0.45));

  // Shadowgraph Laplacian (bounded second derivative for fine shockfront glints, never blowing out flat regions)
  let lapRaw = abs((fR.w + fL.w + fU.w + fD.w) - 4.0 * fieldC.w) * 4.5 * gain;
  let shock = pow(tanh(lapRaw * 0.45), 2.2) * 0.65 + pow(tanh(abs(fieldC.z) * 0.45), 2.4) * 0.35;

  // True dark-field knife-edge Schlieren: pure obsidian where ∇n ≈ 0, luminous blown-glass ribbons where rays bend
  let knifeEdge = smoothstep(0.08, 0.76, defl) * (0.82 + 0.18 * U.level);
  let obsidian = vec3f(0.008, 0.011, 0.020);
  let schlieren = obsidian + spectral * knifeEdge * 1.65 + vec3f(0.85, 0.93, 1.0) * shock * 0.52;

  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let advUv = clamp(uv - velC.xy * 0.006, vec2f(0.001), vec2f(0.999));
  let prev = max(textureSample(prevFrame, samp, advUv).rgb, vec3f(0.0));
  let fresh = schlieren + plateCol * clamp(param(2u), 0.0, 0.25);
  let rawCol = mix(prev * 0.94, fresh, 0.28);
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.40);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'elastic-turbulence',
    name: 'Viscoelastic Polymer Webs',
    description: 'Low-Reynolds-number elastic turbulence stretching luminous polymer threads along the fluid strain eigenvectors into taut, coiling spiderweb filaments.',
    usesFeedback: true,
    defaultParams: [1.15, 0.88, 0.22, 0.0],
    palette: ['#38bdf8', '#f59e0b', '#a855f7'],
    wgsl: /* wgsl */ `
fn polymerStream(p: vec2f, vel: vec2f, h: f32, t: f32) -> f32 {
  let q = p * 5.2 - vel * 2.4 + vec2f(sin(p.y * 4.1 + t * 0.45), cos(p.x * 3.7 - t * 0.38)) * 0.55;
  let w1 = sin(q.x * 1.6 + sin(q.y * 1.9 + h * 4.2) + t * 0.35);
  let w2 = cos(q.y * 2.3 - cos(q.x * 2.1 - h * 3.6) - t * 0.28);
  let w3 = sin((q.x + q.y) * 3.1 + w1 * 1.8 - w2 * 1.4);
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
  let decay = clamp(param(1u), 0.55, 0.90);
  let advUv = clamp(uv - vel * (0.020 * stretch), vec2f(0.001), vec2f(0.999));
  let prev0 = textureSample(prevFrame, samp, advUv).rgb;
  let dir = normalize(vel + vec2f(1e-4, 0.0));
  let prevA = textureSample(prevFrame, samp, clamp(advUv + dir * px * 2.6, vec2f(0.001), vec2f(0.999))).rgb;
  let prevB = textureSample(prevFrame, samp, clamp(advUv - dir * px * 2.6, vec2f(0.001), vec2f(0.999))).rgb;
  let web = max(prev0 * 0.56 + (prevA + prevB) * 0.22, vec3f(0.0));

  // Smooth analytical zero-speckle gossamer filaments + crisp luminous ribbon cores
  let s1 = polymerStream(p, vel, field.w, U.time);
  let s2 = polymerStream(p * 1.45 + vec2f(0.7, -0.4), vel * 1.25, field.w + field.z * 0.4, U.time * 1.15);
  let threadA = pow(max(0.0, 1.0 - abs(sin(s1 * 3.14159))), 7.0);
  let threadB = pow(max(0.0, 1.0 - abs(sin(s2 * 3.14159))), 9.0);
  let veil = pow(max(0.0, 1.0 - abs(sin(s1 * 3.14159))), 2.2) * 0.28;

  let strain = smoothstep(0.04, 0.85, abs(field.z) * 2.4 + length(vel) * 2.2 + length(field.xy) * 1.8);
  let filament = (threadA * 0.85 + threadB * 0.72 + veil) * (0.28 + 0.92 * strain);

  let strandCol = mix(U.col0.rgb, mix(U.col1.rgb, U.col2.rgb, clamp(0.5 + 0.5 * s2, 0.0, 1.0)), clamp(length(vel) * 1.6 + 0.2, 0.0, 1.0));
  let hotCore = vec3f(1.0, 0.95, 0.92) * (threadA * threadB * 2.2 + pow(threadA, 2.0) * 0.35) * (0.4 + 0.8 * strain);
  let velvetBg = vec3f(0.012, 0.008, 0.018) + dye * (0.12 + 0.18 * strain);
  let fresh = velvetBg + strandCol * filament * (1.12 + U.hit * 0.28) + hotCore;

  let combined = mix(web * decay, fresh, 0.42);
  let outCol = combined / (vec3f(1.0) + combined * 0.28);
  return vec4f(mix(plateCol, outCol + plateCol * clamp(param(2u), 0.0, 0.42), clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'oobleck-fingers',
    name: 'Shear-Thickening Faraday Relief',
    description: 'Solver-coupled Wyart–Cates shear-thickening & Faraday standing relief: real rate-of-strain jamming fractures high-shear lobes into sculptural bronze & chrome canyons over obsidian liquid.',
    usesFeedback: true,
    defaultParams: [1.2, 0.75, 0.18, 0.0],
    palette: ['#f59e0b', '#e2e8f0', '#1c120c'],
    wgsl: /* wgsl */ `
fn oobleckSolverHeight(uv: vec2f, stepUv: vec2f, drive: f32) -> f32 {
  let u0 = clamp(uv, vec2f(0.002), vec2f(0.998));
  let vC = textureSample(fluidVel, samp, u0).xy;
  let vR = textureSample(fluidVel, samp, clamp(u0 + vec2f(stepUv.x, 0.0), vec2f(0.002), vec2f(0.998))).xy;
  let vL = textureSample(fluidVel, samp, clamp(u0 - vec2f(stepUv.x, 0.0), vec2f(0.002), vec2f(0.998))).xy;
  let vU = textureSample(fluidVel, samp, clamp(u0 + vec2f(0.0, stepUv.y), vec2f(0.002), vec2f(0.998))).xy;
  let vD = textureSample(fluidVel, samp, clamp(u0 - vec2f(0.0, stepUv.y), vec2f(0.002), vec2f(0.998))).xy;
  let field = textureSample(fluidField, samp, u0);

  // Real local rate-of-strain invariant γ̇ from velocity Jacobian -> Wyart–Cates jamming f = r⁴/(1+r⁴)
  // Uses local shear + Faraday envelope (never uniform translation speed) so calm fluid stays dark liquid-obsidian.
  let dvdx = (vR - vL) * 0.5;
  let dvdy = (vU - vD) * 0.5;
  let sxx = dvdx.x;
  let syy = dvdy.y;
  let sxy = 0.5 * (dvdx.y + dvdy.x);
  let shearRate = sqrt(max(0.0, (sxx - syy) * (sxx - syy) + 4.0 * sxy * sxy)) + abs(dvdx.y - dvdy.x) * 0.45;
  let eta = sampleFaradayEta(u0);
  let oilH = sampleSurfaceH(u0) * 400.0;
  let faradayEnv = tanh(abs(eta) * 14.0);
  let meniscusGrad = tanh(length(field.xy) * 1.4);
  let r = (shearRate * 3.8 + faradayEnv * 0.95 + meniscusGrad * 0.72 + U.hit * 0.18) * drive;
  let r2 = r * r;
  let fJam = (r2 * r2) / (1.0 + r2 * r2);

  let ridge = clamp(fJam * (0.45 + 0.65 * faradayEnv + 0.35 * meniscusGrad) + tanh(abs(field.z) * 0.8) * 0.32 + clamp(oilH, 0.0, 0.5) * 0.35, 0.0, 1.15);
  return ridge * clamp(drive, 0.45, 1.45);
}

fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let stepUv = px * 2.5;
  let field = textureSample(fluidField, samp, uv);
  let vel = textureSample(fluidVel, samp, uv).xy;
  let prevSample = textureSample(prevFrame, samp, clamp(uv - vel * 0.004, vec2f(0.001), vec2f(0.999)));
  let prevH = prevSample.a;

  let drive = max(0.35, param(0u));
  let targetH = oobleckSolverHeight(uv, stepUv, drive);
  let h = mix(prevH * 0.86, targetH, 0.24 + U.hit * 0.10);

  // Finite-difference surface normal of the jammed solver-coupled Faraday/strain heightfield
  let hR = oobleckSolverHeight(uv + vec2f(stepUv.x, 0.0), stepUv, drive);
  let hU = oobleckSolverHeight(uv + vec2f(0.0, stepUv.y), stepUv, drive);
  let slopeVec = vec2f((h - hR) * 16.0 + field.x * 1.4, (h - hU) * 16.0 + field.y * 1.4);
  let nrm = normalize(vec3f(slopeVec, 0.48));

  let keyDir = normalize(vec3f(0.56, 0.64, 0.52));
  let rimDir = normalize(vec3f(-0.74, -0.46, 0.48));
  let diff = max(0.0, dot(nrm, keyDir));
  let specKey = pow(max(0.0, dot(nrm, keyDir)), 28.0);
  let specRim = pow(max(0.0, dot(nrm, rimDir)), 10.0);
  let fresnel = pow(max(0.0, 1.0 - max(0.0, nrm.z)), 2.5);

  // Sculpted dark obsidian valleys with molten-bronze & chrome Faraday ridge relief
  let relief = smoothstep(0.14, 0.72, h);
  let canyon = smoothstep(0.10, 0.62, length(slopeVec) * 0.55);
  let obsidianValley = vec3f(0.015, 0.012, 0.018) + U.col2.rgb * 0.06;
  let sculptedBody = obsidianValley * (0.55 + relief * 1.2) + U.col0.rgb * (pow(diff, 2.6) * relief * canyon * 0.58);
  let bronzeRim = mix(vec3f(0.92, 0.50, 0.14), U.col0.rgb, 0.50) * (specRim * 1.25 * (0.3 + relief) + fresnel * (0.14 + relief * 0.85) + canyon * 0.28);
  let chromeGlint = vec3f(1.0, 0.96, 0.90) * (specKey * 1.85 * (0.25 + relief) + pow(fresnel, 3.0) * 0.32);
  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let freshCol = sculptedBody + bronzeRim + chromeGlint + plateCol * clamp(param(2u), 0.0, 0.20);
  let smoothed = mix(prevSample.rgb * 0.92, freshCol, 0.36);
  let outCol = smoothed / (vec3f(1.0) + smoothed * 0.34);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), h);
}
`,
  },
  {
    id: 'active-nematics',
    name: 'Active Nematic Liquid Crystal',
    description: 'Solver-coupled 2D Beris–Edwards Q-tensor Schlieren microscopy: velvety black 4-brush extinction crosses, electric Michel–Lévy birefringent domains, and live ±1/2 topological defects docked to oil menisci.',
    usesFeedback: false,
    defaultParams: [1.1, 2.6, 0.15, 0.0],
    palette: ['#3b82f6', '#f59e0b', '#ef4444'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let aspect = U.res.x / max(U.res.y, 1.0);
  let p = (uv - 0.5) * vec2f(aspect, 1.0);
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let t = U.time;

  var qx: f32 = 0.0;
  var qy: f32 = 0.0;
  var order: f32 = 0.0;
  var qCharge: f32 = 0.0;

  if ((u32(U.flags) & 32u) != 0u) {
    // Live GPU 2D Beris–Edwards Q-tensor solver (nematicPlate.ts): (Q_xx, Q_xy, S, winding ±1/2)
    let qData = sampleNematicQ(uv);
    qx = qData.x + vel.x * 0.18 + field.x * 0.12;
    qy = qData.y + vel.y * 0.18 + field.y * 0.12;
    order = clamp(max(qData.z, length(vec2f(qx, qy))) * 1.95 * max(0.35, param(0u)), 0.0, 1.45);
    qCharge = qData.w;
  } else {
    // Analytical fallback when Active Nematic solver dial is 0
    let w = p * 3.2 - vel * 1.35 + field.xy * 0.55;
    let a1 = sin(w.x * 1.3 + cos(w.y * 1.4 - t * 0.22)) + 0.5 * cos((w.x - w.y) * 2.1 + t * 0.18);
    let a2 = cos(w.y * 1.5 - sin(w.x * 1.2 + t * 0.19)) + 0.5 * sin((w.x + w.y) * 2.0 - t * 0.15);
    qx = a1 * 0.65 + vel.x * 2.4 + field.x * 1.8;
    qy = a2 * 0.65 + vel.y * 2.4 + field.y * 1.8;
    order = clamp(length(vec2f(qx, qy)) * max(0.3, param(0u)), 0.0, 1.45);
  }
  let theta = 0.5 * atan2(qy, qx);

  // Crossed-polarizer transmittance: sin²(2θ - φ) produces velvety 4-brush Schlieren crosses
  let polAngle = t * 0.09;
  let brushes = sin(2.0 * theta - polAngle);
  let extinct = brushes * brushes;

  // Smooth Michel–Lévy birefringent interference spectrum driven by real optical path difference
  let oilPhase = sampleOilPhase(uv);
  let retard = (order * 1.45 + tanh(field.w) * 1.35 + oilPhase * 0.55 + U.mid * 0.12) * clamp(param(1u), 0.9, 2.8);
  let biref = vec3f(
    0.5 + 0.5 * cos(retard),
    0.5 + 0.5 * cos(retard - 2.094),
    0.5 + 0.5 * cos(retard - 4.188)
  );
  let tintedBiref = mix(biref, mix(U.col0.rgb, U.col1.rgb, clamp(order * 0.7, 0.0, 1.0)), 0.32);

  // Highlight motile +1/2 comet defects in warm amber-gold and -1/2 trefoils in cool electric cobalt
  let plusCore = smoothstep(0.18, 0.52, qCharge);
  let minusCore = smoothstep(0.18, 0.52, -qCharge);
  let defectCore = exp(-order * 5.8) * (0.38 + 0.22 * U.hit);
  let defectGlow = U.col1.rgb * (defectCore * 0.45 + plusCore * (0.85 + 0.25 * U.hit))
    + U.col0.rgb * (minusCore * (0.72 + 0.20 * U.hit));

  let col = tintedBiref * extinct * (0.20 + 0.85 * smoothstep(0.08, 1.05, order)) + defectGlow;
  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let rawCol = col + plateCol * clamp(param(2u), 0.0, 0.28);
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.25);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'cholesteric-opal',
    name: 'Cholesteric Liquid-Opal Mirror',
    description: 'Helical Bragg-reflective liquid crystal shifting iridescently from morpho blue to emerald, violet, and molten gold wherever local shear waves compress the helical pitch.',
    usesFeedback: true,
    defaultParams: [1.1, 0.85, 0.2, 0.0],
    palette: ['#06b6d4', '#8b5cf6', '#f59e0b'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let dye = textureSample(fluidDye, samp, uv);
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  // Bragg wavelength λ = n · P · cos(θ) shifted smoothly by local shear & meniscus tilt
  let speed = tanh(length(vel) * 1.15);
  let slope = tanh(length(field.xy) * 0.85);
  let vort = tanh(abs(field.z) * 0.85);
  let tilt = clamp(slope * 0.78, 0.0, 0.76);
  let cosTheta = sqrt(max(0.24, 1.0 - tilt * tilt));
  let pitch = (0.64 - speed * 0.22 * clamp(param(0u), 0.4, 1.8) + tanh(field.w) * 0.26) * cosTheta;

  // Narrow-band Australian black-opal spectral Bragg reflectance: deep obsidian + cyan, violet, gold fire
  let phase = pitch * 5.6 * clamp(param(1u), 0.5, 1.4) + U.time * 0.10;
  let w0 = pow(0.5 + 0.5 * cos(phase), 2.2);
  let w1 = pow(0.5 + 0.5 * cos(phase + 2.094), 2.2);
  let w2 = pow(0.5 + 0.5 * cos(phase + 4.188), 2.2);
  let opal = U.col0.rgb * w0 * 1.15 + U.col1.rgb * w1 * 1.25 + U.col2.rgb * w2 * 1.05;

  // True Australian Black Opal: deep obsidian body with vivid Bragg fire igniting smoothly on menisci & shear curls
  let oilEdge = sampleOilPhase(uv);
  let fireMask = smoothstep(0.14, 0.76, slope * 1.15 + vort * 0.85 + speed * 0.58 + tanh(field.w) * 0.28);
  let shearRidge = pow(clamp(vort * 1.05 + slope * 0.95, 0.0, 1.0), 2.2);
  let obsidian = vec3f(0.008, 0.010, 0.024) + vec3f(0.014, 0.016, 0.036) * oilEdge;
  let fire = obsidian + opal * (0.08 + 1.35 * fireMask) + mix(U.col0.rgb, U.col2.rgb, 0.5) * shearRidge * (0.48 + 0.18 * U.hit);

  let advUv = clamp(uv - vel * 0.004, vec2f(0.001), vec2f(0.999));
  let prev = max(textureSample(prevFrame, samp, advUv).rgb, vec3f(0.0));
  let safePlate = min(plateCol, vec3f(1.0));
  let fresh = fire + safePlate * clamp(param(2u), 0.0, 0.18) * (0.35 + 0.65 * fireMask);
  let rawCol = mix(prev * 0.95, fresh, 0.16);
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.30);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  // ── Part 2: Frontier / Unsolved Liquid Physics (PLAN 34a-12) ──────────
  {
    id: 'pilot-wave',
    name: 'Pilot-Wave Quantum Walkers',
    description: 'Solver-coupled Couder–Bush hydrodynamic quantum corrals: live FaradayPlate standing waves (η) bend across deformable oil–water emulsion boundaries, focusing wave caustics and refractive walker crests.',
    usesFeedback: true,
    defaultParams: [1.15, 0.84, 0.22, 0.0],
    palette: ['#38bdf8', '#fbbf24', '#080e1f'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let s = px * 3.0;
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  let drive = clamp(param(0u), 0.35, 2.2);
  let memDecay = clamp(param(1u), 0.55, 0.94);

  // Live FaradayPlate standing-wave height η(x,y) + real gradient & Laplacian wave caustics
  let eC = sampleFaradayEta(uv);
  let eR = sampleFaradayEta(uv + vec2f(s.x, 0.0));
  let eL = sampleFaradayEta(uv - vec2f(s.x, 0.0));
  let eU = sampleFaradayEta(uv + vec2f(0.0, s.y));
  let eD = sampleFaradayEta(uv - vec2f(0.0, s.y));
  let etaGrad = vec2f(eR - eL, eU - eD) * 0.5;
  let etaLap = (eR + eL + eU + eD) - 4.0 * eC;

  // Live oil-water emulsion boundary (SurfaceHeight + mix.r) acts as the deformable quantum corral wall
  let oilPhase = sampleOilPhase(uv);
  let oilH = sampleSurfaceH(uv) * 500.0;
  let oilR = sampleOilPhase(uv + vec2f(s.x, 0.0));
  let oilL = sampleOilPhase(uv - vec2f(s.x, 0.0));
  let oilU = sampleOilPhase(uv + vec2f(0.0, s.y));
  let oilD = sampleOilPhase(uv - vec2f(0.0, s.y));
  let wallGrad = vec2f(oilR - oilL, oilU - oilD) * 0.5 + field.xy * 0.65;
  let corralWall = smoothstep(0.03, 0.35, length(wallGrad) + abs(field.z) * 1.6);

  // Stroboscopic Couder-Bush wave envelope: uses positive Faraday energy |η|, |∇η|, |∇²η|
  // and temporal persistence so subharmonic 17 Hz wave oscillation never strobes frame-to-frame.
  let etaEnv = tanh(abs(eC) * 16.0);
  let etaSlope = tanh(length(etaGrad) * 26.0);
  let etaCurv = tanh(abs(etaLap) * 34.0);
  let waveSig = etaEnv * drive + tanh(field.w) * 0.65 + (oilH - 0.35) * 0.45;
  let caust = pow(clamp((etaCurv * 0.9 + etaSlope * 0.9 + tanh(abs(field.z) * 1.2) * 0.85 + tanh(length(vel)) * 0.6) * drive * 0.65, 0.0, 1.4), 1.35);

  // Local wave-energy crests & oil domes form refractive bouncing walker droplets
  let peakRaw = etaCurv * smoothstep(0.06, 0.45, etaEnv * drive + length(vel) * 0.65 + oilPhase * 0.45);
  let walkerCore = smoothstep(0.40, 0.98, peakRaw + pow(clamp(oilH * (1.0 - corralWall * 0.55), 0.0, 1.0), 1.7) * 0.72);
  let walkerHalo = smoothstep(0.14, 0.56, peakRaw + corralWall * 0.42) * (1.0 - walkerCore * 0.65);

  // Memory trail advected smoothly along live solver velocity
  let advUv = clamp(uv - vel * 0.009, vec2f(0.001), vec2f(0.999));
  let prev = textureSample(prevFrame, samp, advUv).rgb;

  let deep = U.col2.rgb * (0.45 + 0.40 * oilPhase) + dye * 0.18;
  let waveTint = mix(U.col0.rgb, U.col1.rgb, clamp(0.4 + 0.5 * tanh(waveSig * 1.4), 0.0, 1.0));
  let corralCaustic = U.col1.rgb * corralWall * (0.42 + 0.78 * caust + 0.22 * U.hit);
  let walkers = vec3f(1.0, 0.97, 0.90) * walkerCore * (1.25 + 0.25 * U.hit) + U.col1.rgb * walkerHalo * 0.85;
  let fresh = deep + waveTint * (caust * 0.82 + etaEnv * 0.55) + corralCaustic + walkers;
  let smoothed = mix(prev * (0.82 + 0.14 * memDecay), fresh, 0.24);
  let rawCol = max(smoothed, plateCol * clamp(param(2u), 0.0, 0.35));
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.34);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'odd-viscosity',
    name: 'Odd-Viscosity Edge Waves',
    description: 'Chiral active fluid with skew-symmetric odd viscosity (ν_o ∇²u⊥): strictly unidirectional emerald and molten-gold topological waves glide one-way around every boundary with zero back-scatter.',
    usesFeedback: true,
    defaultParams: [1.25, 0.88, 0.18, 0.0],
    palette: ['#10b981', '#f59e0b', '#050b0c'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let s = px * 3.5;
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

  // Smooth dye & plate intensity gradient captures every fluid interface cleanly
  let dR = length(textureSample(fluidDye, samp, clamp(uv + vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).rgb);
  let dL = length(textureSample(fluidDye, samp, clamp(uv - vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).rgb);
  let dU = length(textureSample(fluidDye, samp, clamp(uv + vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).rgb);
  let dD = length(textureSample(fluidDye, samp, clamp(uv - vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).rgb);
  let dyeC = textureSample(fluidDye, samp, uv).rgb;
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  // Skew-symmetric perpendicular Laplacian: ν_o ∇²u⊥ = (-∇²v_y, +∇²v_x)
  let lapV = (vR + vL + vU + vD) - 4.0 * vC;
  let oddForce = vec2f(-lapV.y, lapV.x) * (18.0 * max(0.3, param(0u)));

  let gradN = vec2f(dR - dL, dU - dD) * 2.2
    + vec2f(fR.w - fL.w, fU.w - fD.w) * 4.5
    + fC.xy * 1.6
    + vec2f(vR.x - vL.x, vU.y - vD.y) * 1.8;
  let gradNorm = tanh(length(gradN) * 0.55);
  let speed = tanh(length(vC) * 1.4);
  let vort = tanh(abs(fC.z) * 0.95);
  let edgeBand = smoothstep(0.22, 0.72, gradNorm + vort * 0.55 + tanh(length(oddForce) * 0.25) * 0.35);
  let rimCore = pow(smoothstep(0.42, 0.88, gradNorm * 1.05 + vort * 0.65), 1.8);
  let tangent = normalize(vec2f(-gradN.y, gradN.x) + vec2f(1e-4, 0.0));

  // Smooth unidirectional chiral transport along the boundary tangent
  let chiralShift = tangent * (0.007 * edgeBand * clamp(param(0u), 0.4, 1.6)) + vC * 0.007;
  let prevChiral = textureSample(prevFrame, samp, clamp(uv - chiralShift, vec2f(0.001), vec2f(0.999))).rgb;

  // Continuous traveling chiral solitons racing one-way around each fluid contour
  let ang = atan2(gradN.y, gradN.x);
  let arcCoord = ang * 4.0 + length(dyeC) * 5.0 + tanh(fC.w) * 6.0 - U.time * 3.4;
  let chiralCrest = pow(0.5 + 0.5 * sin(arcCoord + speed * 3.2), 2.4);
  let secondaryWave = pow(0.5 + 0.5 * sin(arcCoord * 2.0 - U.time * 1.6), 3.2);
  let innerSwirl = smoothstep(0.10, 0.75, speed * 1.1 + length(dyeC) * 0.35);

  // True obsidian-jade interior so emerald & molten-gold edge waves pop cleanly without blowing out
  let obsidian = vec3f(0.007, 0.020, 0.024) + vec3f(0.010, 0.055, 0.048) * innerSwirl;
  let emerald = mix(vec3f(0.05, 0.82, 0.54), U.col0.rgb, 0.35) * (edgeBand * (0.38 + 0.85 * chiralCrest));
  let goldRim = mix(vec3f(1.0, 0.76, 0.16), U.col1.rgb, 0.35) * (rimCore * (chiralCrest * 1.15 + secondaryWave * 0.65) * (0.9 + 0.28 * U.hit));
  let specEdge = vec3f(0.92, 0.99, 0.95) * pow(rimCore * chiralCrest, 2.4) * 0.55;

  let decay = clamp(param(1u), 0.50, 0.84);
  let fresh = obsidian + emerald + goldRim + specEdge;
  let rawCol = mix(prevChiral * decay, fresh, 0.48) + plateCol * clamp(param(2u), 0.0, 0.16);
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.46);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'contact-pearls',
    name: 'Contact-Line Pinning & Pearling',
    description: 'Solver-coupled De Gennes wetting hysteresis & Plateau–Rayleigh pearling: live SurfaceHeight oil domes and receding capillary bridges refract prismatically with zero procedural Voronoi noise.',
    usesFeedback: true,
    defaultParams: [1.1, 0.82, 0.28, 0.0],
    palette: ['#f8fafc', '#38bdf8', '#f59e0b'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let s = px * 2.5;
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let hyster = clamp(param(0u), 0.35, 2.2);

  // Live SurfaceHeight oil-layer dome thickness h(x,y) (metres -> mm-scale) + mix.r phase fraction
  let hC = max(sampleSurfaceH(uv) * 500.0, field.w * 0.85);
  let hR = max(sampleSurfaceH(uv + vec2f(s.x, 0.0)) * 500.0, textureSample(fluidField, samp, clamp(uv + vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).w * 0.85);
  let hL = max(sampleSurfaceH(uv - vec2f(s.x, 0.0)) * 500.0, textureSample(fluidField, samp, clamp(uv - vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).w * 0.85);
  let hU = max(sampleSurfaceH(uv + vec2f(0.0, s.y)) * 500.0, textureSample(fluidField, samp, clamp(uv + vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).w * 0.85);
  let hD = max(sampleSurfaceH(uv - vec2f(0.0, s.y)) * 500.0, textureSample(fluidField, samp, clamp(uv - vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).w * 0.85);

  let oilPhase = sampleOilPhase(uv);
  let gradH = vec2f(hR - hL, hU - hD) * 0.5;
  let lapH = (hR + hL + hU + hD) - 4.0 * hC;

  // Advancing vs. receding contact-line kinematics: dot(u, -∇h) > 0 advancing front, < 0 pinned receding bridge
  let contactDot = dot(vel, -gradH);
  let recedingPin = smoothstep(0.0, 0.14, -contactDot * 4.5 + max(0.0, lapH) * 2.5);
  let inside = smoothstep(0.06, 0.34, max(hC, oilPhase * 0.92));
  let slopeVec = gradH * (7.5 * hyster) + field.xy * (1.35 * hyster);
  let slopeLen = min(0.95, length(slopeVec));
  let domeZ = sqrt(max(0.06, 1.0 - slopeLen * slopeLen));
  let domeNrm = normalize(vec3f(-slopeVec, domeZ));

  // Wetting hysteresis trail left behind receding oil contact lines
  let prevA = textureSample(prevFrame, samp, clamp(uv - vel * 0.006, vec2f(0.001), vec2f(0.999))).a;
  let wetTrail = clamp(max(inside, prevA * clamp(param(1u), 0.55, 0.88) * 0.90), 0.0, 1.0);

  // Chromatic RGB prism refraction through each real SurfaceHeight capillary dome
  let disp = domeNrm.xy * (0.044 * inside * hyster);
  let refrR = textureSample(plateTex, samp, clamp(uv - disp * 1.26, vec2f(0.001), vec2f(0.999))).r;
  let refrG = textureSample(plateTex, samp, clamp(uv - disp * 1.00, vec2f(0.001), vec2f(0.999))).g;
  let refrB = textureSample(plateTex, samp, clamp(uv - disp * 0.76, vec2f(0.001), vec2f(0.999))).b;
  let refracted = vec3f(refrR, refrG, refrB);

  let keyDir = normalize(vec3f(-0.46, 0.58, 0.67));
  let rimDir = normalize(vec3f(0.56, -0.56, 0.61));
  let specKey = pow(max(0.0, dot(domeNrm, keyDir)), 42.0) * inside;
  let specSub = pow(max(0.0, dot(domeNrm, keyDir)), 8.0) * inside;
  let caustic = pow(max(0.0, dot(domeNrm, rimDir)), 4.0) * smoothstep(0.10, 0.78, slopeLen) * inside;
  let fresnel = pow(max(0.0, 1.0 - max(0.0, domeNrm.z)), 2.2) * inside;
  let meniscusRim = smoothstep(0.14, 0.68, abs(field.z) * 1.8 + slopeLen * 0.9) * inside;

  // Glossy dark wet-glass cover plate between pearls + luminous refracting capillary beads
  let glassSheet = vec3f(0.012, 0.018, 0.032) + plateCol * (0.28 + 0.14 * wetTrail) + dye * (0.12 + 0.12 * wetTrail);
  let tint = mix(U.col1.rgb, U.col2.rgb, clamp(recedingPin * 0.85 + 0.15 * oilPhase, 0.0, 1.0));
  let pearlFill = refracted * (0.72 + 0.48 * domeZ) + dye * (0.34 * domeZ)
    + tint * (0.12 + specSub * 0.44 + caustic * 1.05 + fresnel * 0.72);
  let glint = vec3f(1.0, 0.99, 0.97) * (specKey * 1.55 + meniscusRim * (0.26 + 0.18 * recedingPin));

  let composed = mix(glassSheet, pearlFill, inside) + glint;
  let outCol = composed / (vec3f(1.0) + composed * 0.44);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), wetTrail);
}
`,
  },
  {
    id: 'sonoluminescence',
    name: 'Sonoluminescence & Cavitation',
    description: 'Solver-coupled acoustic cavitation: live Faraday cavity standing waves and Hele-Shaw vortex low-pressure cores weave Bjerknes microbubble trees that collapse in 15,000 K UV-cyan flashes and shockwaves.',
    usesFeedback: true,
    defaultParams: [1.2, 0.86, 0.16, 0.0],
    palette: ['#e0f2fe', '#38bdf8', '#020617'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let s = px * 2.8;
  let vC = textureSample(fluidVel, samp, uv).xy;
  let vR = textureSample(fluidVel, samp, clamp(uv + vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let vL = textureSample(fluidVel, samp, clamp(uv - vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let vU = textureSample(fluidVel, samp, clamp(uv + vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).xy;
  let vD = textureSample(fluidVel, samp, clamp(uv - vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).xy;
  let field = textureSample(fluidField, samp, uv);
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  // Live acoustic cavity standing wave from FaradayPlate.eta + live FFT sub-bass/mid drive
  let eC = sampleFaradayEta(uv);
  let eR = sampleFaradayEta(uv + vec2f(s.x, 0.0));
  let eL = sampleFaradayEta(uv - vec2f(s.x, 0.0));
  let eU = sampleFaradayEta(uv + vec2f(0.0, s.y));
  let eD = sampleFaradayEta(uv - vec2f(0.0, s.y));
  let etaGrad = vec2f(eR - eL, eU - eD) * 0.5;
  let etaLap = (eR + eL + eU + eD) - 4.0 * eC;

  let rad = length((uv - 0.5) * vec2f(U.res.x / max(U.res.y, 1.0), 1.0));
  let fftLow = textureSample(audioTex, samp, vec2f(clamp(rad * 0.45, 0.02, 0.35), 0.25)).r;
  let fftMid = textureSample(audioTex, samp, vec2f(clamp(0.35 + rad * 0.4, 0.25, 0.85), 0.25)).r;
  let gain = clamp(param(0u), 0.35, 2.0);

  // Real hydrodynamic vorticity ω = ∇×u and positive acoustic envelope (no 22 Hz sign-flipping strobe)
  let vort = (vR.y - vL.y) - (vU.x - vD.x);
  let conv = -((vR.x - vL.x) + (vU.y - vD.y));
  let etaEnv = tanh(abs(eC) * 14.0);
  let etaGradEnv = tanh(length(etaGrad) * 18.0);
  let etaLapEnv = tanh(abs(etaLap) * 24.0);
  let shearStr = abs(vort) * 3.4 + max(0.0, conv) * 3.6 + etaGradEnv * 0.95;

  // Bjerknes microbubble filament tree traces real vorticity/pressure ridges converging toward acoustic antinodes
  let ridgeA = smoothstep(0.12, 0.78, shearStr * gain);
  let ridgeB = pow(clamp(etaLapEnv * 0.95 + tanh(abs(field.z) * 1.4) * 0.75, 0.0, 1.25), 1.9);
  let tree = (ridgeA * 0.75 + ridgeB * 0.65) * (0.42 + 0.45 * U.bass + tanh(length(vC)) * 0.85);

  // Acoustic standing pressure rings directly from real Faraday cavity energy envelope
  let standing = pow(clamp(etaEnv * 0.95 + tanh(abs(field.w) * 0.35) * 0.4, 0.0, 1.1), 2.0) * (0.28 + 0.32 * U.mid);

  // Rayleigh–Plesset cavitation collapse at real vorticity/acoustic antinodes -> 15,000 K UV-cyan flash
  let collapseDrive = clamp((0.46 + U.bass * 0.42 + U.hit * 0.45 + fftLow * 0.14) * gain, 0.30, 1.45);
  let corePot = clamp((abs(vort) * 2.8 + etaEnv * 1.05 + max(0.0, conv) * 2.2) * gain, 0.0, 1.8);
  let starCore = pow(smoothstep(0.55, 1.38, corePot), 2.6) * 2.0 * collapseDrive;
  let starHalo = pow(smoothstep(0.24, 1.10, corePot), 1.6) * 0.72 * collapseDrive;
  let shockRing = pow(clamp(etaLapEnv * smoothstep(0.08, 0.55, etaEnv + length(vC)), 0.0, 1.2), 1.8) * collapseDrive;

  // Expanding shockwave advection with smooth temporal persistence in ping-pong feedback
  let prev = textureSample(prevFrame, samp, clamp(uv - vC * 0.008, vec2f(0.001), vec2f(0.999))).rgb;
  let decay = clamp(param(1u), 0.55, 0.88);

  let abyss = vec3f(0.005, 0.012, 0.032) * (1.0 + 0.35 * U.mid) + vec3f(0.01, 0.035, 0.09) * standing;
  let cyanIce = mix(vec3f(0.18, 0.76, 1.0), U.col1.rgb, 0.35);
  let uvViolet = vec3f(0.52, 0.34, 1.0);
  let filaments = cyanIce * (tree * 1.15 + shockRing * 0.65) + uvViolet * (ridgeB * 0.55 + shockRing * 0.48);
  let starLight = cyanIce * starHalo * 1.05 + vec3f(0.96, 0.99, 1.0) * starCore * 1.25;

  let fresh = abyss + filaments + starLight;
  let rawCol = mix(prev * (0.80 + 0.14 * decay), fresh, 0.26) + plateCol * clamp(param(2u), 0.0, 0.14);
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.38);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
];

export function findBuiltInPhysicsCartridge(id: string): BuiltInPhysicsCartridge | undefined {
  return BUILTIN_PHYSICS_CARTRIDGES.find((c) => c.id === id);
}
