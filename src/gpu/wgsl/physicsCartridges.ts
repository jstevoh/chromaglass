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

  // Principal strain angle drives platelet tilt relative to directional studio rim lamp
  let theta = 0.5 * atan2(2.0 * sxy, sxx - syy + 1e-5);
  let lampAng = U.time * 0.12 + U.beatPos * 0.15;
  let nrm = normalize(vec3f(cos(theta) * (0.45 + shearMag * 3.0), sin(theta) * (0.45 + shearMag * 3.0), 1.0));
  let lightDir = normalize(vec3f(cos(lampAng) * 0.72, sin(lampAng) * 0.72, 0.68));
  let spec = pow(max(0.0, dot(nrm, lightDir)), 6.0);
  let silk = pow(abs(sin(theta - lampAng + length(vC) * 4.5)), 2.2);

  // Fine pearlescent mica sparkle advected with fluid velocity
  let grainUv = uv * 5.5 - vC * 0.18 + vec2f(U.time * 0.015, -U.time * 0.01);
  let sparkle = textureSample(noiseTex, repeatSamp, grainUv).r;
  let micro = smoothstep(0.62, 0.98, sparkle) * (0.35 + shearMag * 6.0);

  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let prev = textureSample(prevFrame, samp, clamp(uv - vC * 0.012, vec2f(0.001), vec2f(0.999))).rgb;

  let sheen = clamp(shearMag * 4.8 + length(vC) * 1.35, 0.0, 1.35);
  let metallic = mix(U.col2.rgb * 0.42, U.col1.rgb, silk) * (0.14 + sheen * 0.68)
    + U.col0.rgb * (spec * (0.38 + sheen * 0.55) + micro * 0.42);
  let tinted = mix(metallic, metallic * (0.55 + dye * 1.15), clamp(param(2u), 0.0, 1.0));
  let rawCol = max(tinted * 0.68 + prev * 0.36, plateCol * clamp(param(3u), 0.0, 0.6));
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.28);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'schlieren-optics',
    name: 'Color-Grid Schlieren Optics',
    description: 'Virtual knife-edge & color-grid focal-plane filter turning invisible refractive-index gradients (∇n from surface height, velocity heat, and pressure) into luminous blown-glass ribbons.',
    usesFeedback: false,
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

  // Optical ray deflection proportional to refractive-index gradient ∇n
  let gain = max(0.25, param(0u));
  let grad = (fieldC.xy * 1.4 + vec2f(fR.w - fL.w, fU.w - fD.w) * 4.5 + velC.xy * 0.45) * gain;
  let defl = length(grad);
  let ang = atan2(grad.y, grad.x);

  // Color-grid filter at focal plane (amber / cyan / magenta spectral bands)
  let c0 = U.col0.rgb * max(0.0, cos(ang - 0.3));
  let c1 = U.col1.rgb * max(0.0, cos(ang - 2.4));
  let c2 = U.col2.rgb * max(0.0, cos(ang + 1.9));
  let rainbow = (c0 + c1 + c2) * (0.55 + 0.45 * sin(defl * 7.5 - U.time * 0.8));

  // Shadowgraph Laplacian (second derivative catches sharp acoustic shockfronts)
  let lap = abs((fR.w + fL.w + fU.w + fD.w) - 4.0 * fieldC.w) * 28.0 * gain;
  let knifeEdge = smoothstep(0.03, 0.85, defl) * (0.65 + 0.35 * U.level);
  let schlieren = rainbow * knifeEdge * 1.35 + vec3f(0.95, 0.97, 1.0) * min(1.2, lap * 0.85 + abs(fieldC.z) * 0.45);

  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let blended = schlieren + plateCol * clamp(param(2u), 0.0, 0.5);
  return vec4f(mix(plateCol, blended, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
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
  let fresh = velvetBg + strandCol * filament * (1.15 + U.hit * 0.65) + hotCore;

  let combined = fresh * 0.62 + web * (decay * 0.58);
  let outCol = combined / (vec3f(1.0) + combined * 0.25);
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

  // Real rate-of-strain invariant γ̇ from live Hele-Shaw velocity Jacobian -> Wyart–Cates jamming f = r⁶/(1+r⁶)
  let dvdx = (vR - vL) * 0.5;
  let dvdy = (vU - vD) * 0.5;
  let sxx = dvdx.x;
  let syy = dvdy.y;
  let sxy = 0.5 * (dvdx.y + dvdy.x);
  let shearRate = sqrt(max(0.0, (sxx - syy) * (sxx - syy) + 4.0 * sxy * sxy)) + abs(dvdx.y - dvdy.x) * 0.45;
  let r = (shearRate * 6.5 + length(vC) * 1.85 + U.hit * 0.42) * drive;
  let r2 = r * r;
  let fJam = (r2 * r2 * r2) / (1.0 + r2 * r2 * r2);

  // Live FaradayPlate standing-wave relief (mm) + real oil thickness / meniscus elevation
  let eta = sampleFaradayEta(u0);
  let oilH = sampleSurfaceH(u0);
  let faradayCrest = clamp(abs(eta) * 2.8 + max(0.0, eta) * 2.2, 0.0, 1.35);
  let ridge = clamp(fJam * (0.68 + 0.65 * faradayCrest) + abs(field.z) * 0.58 + oilH * 0.32 + field.w * 0.24, 0.0, 1.35);
  return ridge * clamp(drive, 0.4, 1.6);
}

fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let stepUv = px * 2.5;
  let field = textureSample(fluidField, samp, uv);
  let vel = textureSample(fluidVel, samp, uv).xy;
  let prevH = textureSample(prevFrame, samp, clamp(uv - vel * 0.004, vec2f(0.001), vec2f(0.999))).a;

  let drive = max(0.35, param(0u));
  let targetH = oobleckSolverHeight(uv, stepUv, drive);
  let h = mix(prevH * 0.78, targetH, 0.46 + U.hit * 0.32);

  // Finite-difference surface normal of the jammed solver-coupled Faraday/strain heightfield
  let hR = oobleckSolverHeight(uv + vec2f(stepUv.x, 0.0), stepUv, drive);
  let hU = oobleckSolverHeight(uv + vec2f(0.0, stepUv.y), stepUv, drive);
  let nrm = normalize(vec3f((h - hR) * 22.0 + field.x * 2.8, (h - hU) * 22.0 + field.y * 2.8, 0.36));

  let keyDir = normalize(vec3f(0.56, 0.64, 0.52));
  let rimDir = normalize(vec3f(-0.74, -0.46, 0.48));
  let diff = max(0.0, dot(nrm, keyDir));
  let specKey = pow(max(0.0, dot(nrm, keyDir)), 30.0);
  let specRim = pow(max(0.0, dot(nrm, rimDir)), 10.0);
  let fresnel = pow(max(0.0, 1.0 - max(0.0, nrm.z)), 2.8);

  // Fracture canyon highlights where curvature spikes across jammed shear bands
  let canyon = smoothstep(0.18, 0.78, abs(hR - h) * 14.0 + abs(hU - h) * 14.0);
  let obsidianValley = vec3f(0.020, 0.017, 0.024) + U.col2.rgb * 0.05;
  let sculptedBody = obsidianValley * (0.42 + h * 1.55) + U.col0.rgb * (pow(diff, 2.0) * h * 0.52);
  let bronzeRim = mix(vec3f(0.90, 0.48, 0.14), U.col0.rgb, 0.55) * (specRim * 1.4 + fresnel * (0.18 + h * 0.96) + canyon * 0.35);
  let chromeGlint = vec3f(1.0, 0.97, 0.92) * (specKey * 2.35 + pow(fresnel, 3.0) * 0.44);
  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let rawCol = sculptedBody + bronzeRim + chromeGlint + plateCol * clamp(param(2u), 0.0, 0.28);
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.22);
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
  let polAngle = t * 0.10 + U.barPhase * 0.45;
  let brushes = sin(2.0 * theta - polAngle);
  let extinct = brushes * brushes;

  // Smooth Michel–Lévy birefringent interference spectrum
  let oilPhase = sampleOilPhase(uv);
  let retard = (order * 1.65 + field.w * 2.2 + oilPhase * 0.55 + U.mid * 0.42) * max(0.7, param(1u));
  let biref = vec3f(
    0.5 + 0.5 * cos(retard),
    0.5 + 0.5 * cos(retard - 2.094),
    0.5 + 0.5 * cos(retard - 4.188)
  );
  let tintedBiref = mix(biref, mix(U.col0.rgb, U.col1.rgb, clamp(order * 0.7, 0.0, 1.0)), 0.28);

  // Highlight motile +1/2 comet defects in warm amber-gold and -1/2 trefoils in cool electric cobalt
  let plusCore = smoothstep(0.18, 0.52, qCharge);
  let minusCore = smoothstep(0.18, 0.52, -qCharge);
  let defectCore = exp(-order * 5.8) * (0.45 + 0.50 * U.hit);
  let defectGlow = U.col1.rgb * (defectCore * 0.55 + plusCore * (0.95 + 0.55 * U.hit))
    + U.col0.rgb * (minusCore * (0.80 + 0.35 * U.hit));

  let col = tintedBiref * extinct * (0.28 + 0.90 * smoothstep(0.05, 1.05, order)) + defectGlow;
  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let outCol = col + plateCol * clamp(param(2u), 0.0, 0.35);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'cholesteric-opal',
    name: 'Cholesteric Liquid-Opal Mirror',
    description: 'Helical Bragg-reflective liquid crystal shifting iridescently from morpho blue to emerald, violet, and molten gold wherever local shear waves compress the helical pitch.',
    usesFeedback: false,
    defaultParams: [1.1, 0.85, 0.2, 0.0],
    palette: ['#06b6d4', '#8b5cf6', '#f59e0b'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let dye = textureSample(fluidDye, samp, uv);
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  // Bragg wavelength λ = n · P · cos(θ) shifted by local shear speed & surface tilt
  let speed = length(vel);
  let slope = length(field.xy);
  let tilt = clamp(slope * 1.45, 0.0, 0.86);
  let cosTheta = sqrt(max(0.16, 1.0 - tilt * tilt));
  let pitch = (0.72 - speed * 0.36 * max(0.2, param(0u)) + field.w * 0.34 + U.bass * 0.14) * cosTheta;

  // Narrow-band Australian black-opal spectral Bragg reflectance
  let phase = pitch * 6.28318 * max(0.4, param(1u)) + U.time * 0.16;
  let opalRaw = vec3f(
    0.5 + 0.5 * cos(phase + 0.2),
    0.5 + 0.5 * cos(phase + 2.15),
    0.5 + 0.5 * cos(phase + 4.05)
  );
  let opal = pow(max(opalRaw, vec3f(0.0)), vec3f(1.35));

  // Keep calm interiors dark black-opal obsidian; ignite brilliant fire along curls & oil menisci
  let activity = smoothstep(0.04, 0.62, slope * 1.9 + speed * 1.4 + abs(field.z) * 1.5 + length(dye.rgb) * 0.32);
  let shearRidge = pow(clamp(abs(field.z) * 1.8 + slope * 1.4 + speed * 1.1, 0.0, 1.0), 2.0);
  let obsidian = vec3f(0.014, 0.016, 0.028);
  let fire = obsidian + opal * (0.14 + 0.95 * activity) + mix(U.col0.rgb, U.col2.rgb, 0.5) * shearRidge * (0.45 + 0.35 * U.hit);

  // Backlit-aware blend: on bright backlit plates (Opal Lava), glaze oil contours without white washout
  let plateLuma = dot(plateCol, vec3f(0.299, 0.587, 0.114));
  let backlitGlaze = mix(fire, plateCol * (0.28 + opal * 0.95) + opal * shearRidge * 0.55, smoothstep(0.48, 0.85, plateLuma) * 0.72);
  let rawCol = backlitGlaze + plateCol * clamp(param(2u), 0.0, 0.28) * (1.0 - smoothstep(0.55, 0.9, plateLuma));
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.20);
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

  // Coupled wave field: live Faraday η when Shaker is active, smoothly backed by solver height/vorticity when quiet
  let etaScaled = tanh(eC * 90.0);
  let etaSlope = length(etaGrad) * 140.0;
  let etaCurv = abs(etaLap) * 260.0;
  let waveSig = etaScaled * drive + field.w * 0.85 + (oilH - 0.35) * 0.55;
  let caust = pow(clamp((etaCurv + etaSlope * 1.4 + abs(field.z) * 1.8 + length(vel) * 0.9) * drive, 0.0, 2.2), 1.25);

  // Local antinode peaks (eC > neighbors & strong concave curvature) form refractive bouncing walker droplets
  let peakRaw = max(0.0, -etaLap) * 280.0 * smoothstep(0.02, 0.35, abs(etaScaled) * drive + length(vel) * 0.8 + oilPhase * 0.45);
  let walkerCore = smoothstep(0.35, 1.15, peakRaw + pow(max(0.0, oilH * (1.0 - corralWall * 0.6)), 1.6) * 0.85);
  let walkerHalo = smoothstep(0.10, 0.58, peakRaw + corralWall * 0.45) * (1.0 - walkerCore * 0.65);

  // Memory trail advected along live solver velocity + phase-wave drift
  let advUv = clamp(uv - (vel * 0.011 + etaGrad * 0.12), vec2f(0.001), vec2f(0.999));
  let prev = textureSample(prevFrame, samp, advUv).rgb;

  let deep = U.col2.rgb * (0.45 + 0.45 * oilPhase) + dye * 0.22;
  let waveTint = mix(U.col0.rgb, U.col1.rgb, clamp(0.5 + 0.5 * tanh(waveSig * 1.6), 0.0, 1.0));
  let corralCaustic = U.col1.rgb * corralWall * (0.52 + 1.05 * caust + 0.42 * U.hit);
  let walkers = vec3f(1.0, 0.97, 0.90) * walkerCore * (1.65 + 0.55 * U.hit) + U.col1.rgb * walkerHalo * 1.05;
  let fresh = deep + waveTint * (caust * 0.95 + abs(etaScaled) * 0.72) + corralCaustic + walkers;
  let rawCol = max(fresh * 0.74 + prev * (memDecay * 0.56), plateCol * clamp(param(2u), 0.0, 0.45));
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.24);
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

  let gradN = vec2f(dR - dL, dU - dD) * 4.5
    + vec2f(fR.w - fL.w, fU.w - fD.w) * 14.0
    + fC.xy * 3.5
    + vec2f(vR.x - vL.x, vU.y - vD.y) * 3.2;
  let gradLen = length(gradN);
  let speed = length(vC);
  let edgeBand = smoothstep(0.04, 0.42, gradLen + abs(fC.z) * 2.4 + length(oddForce) * 0.45);
  let rimCore = pow(smoothstep(0.10, 0.65, gradLen * 1.15 + abs(fC.z) * 2.8), 1.5);
  let tangent = normalize(vec2f(-gradN.y, gradN.x) + vec2f(1e-4, 0.0));

  // Smooth unidirectional chiral transport along the boundary tangent
  let chiralShift = tangent * (0.008 * edgeBand * max(0.35, param(0u))) + vC * 0.008;
  let prevChiral = textureSample(prevFrame, samp, clamp(uv - chiralShift, vec2f(0.001), vec2f(0.999))).rgb;

  // Continuous traveling chiral solitons racing one-way around each fluid contour
  let ang = atan2(gradN.y, gradN.x);
  let arcCoord = ang * 5.0 + length(dyeC) * 10.0 + fC.w * 16.0 - U.time * 4.5 - U.beatPos * 3.14159;
  let chiralCrest = pow(0.5 + 0.5 * sin(arcCoord + speed * 4.5), 2.2);
  let secondaryWave = pow(0.5 + 0.5 * sin(arcCoord * 2.0 - U.time * 1.8), 3.0);
  let innerSwirl = smoothstep(0.02, 0.65, speed * 1.8 + length(dyeC) * 0.55);

  // True obsidian-jade interior so emerald & molten-gold edge waves pop cleanly
  let obsidian = vec3f(0.008, 0.026, 0.028) + vec3f(0.015, 0.095, 0.075) * innerSwirl;
  let emerald = mix(vec3f(0.06, 0.88, 0.58), U.col0.rgb, 0.35) * (edgeBand * (0.55 + 1.15 * chiralCrest) + innerSwirl * 0.25);
  let goldRim = mix(vec3f(1.0, 0.78, 0.18), U.col1.rgb, 0.35) * (rimCore * (chiralCrest * 1.45 + secondaryWave * 0.85) * (1.0 + 0.65 * U.hit));
  let specEdge = vec3f(0.95, 1.0, 0.96) * pow(rimCore * chiralCrest, 2.0) * 0.9;

  let decay = clamp(param(1u), 0.50, 0.86);
  let fresh = obsidian + emerald + goldRim + specEdge;
  let rawCol = fresh * 0.72 + prevChiral * (decay * 0.50) + plateCol * clamp(param(2u), 0.0, 0.22);
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.24);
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
  let glassSheet = vec3f(0.014, 0.020, 0.034) + plateCol * (0.34 + 0.16 * wetTrail) + dye * (0.14 + 0.14 * wetTrail);
  let tint = mix(U.col1.rgb, U.col2.rgb, clamp(recedingPin * 0.85 + 0.15 * oilPhase, 0.0, 1.0));
  let pearlFill = refracted * (0.94 + 0.82 * domeZ) + dye * (0.42 * domeZ)
    + tint * (0.16 + specSub * 0.58 + caustic * 1.55 + fresnel * 0.90);
  let glint = vec3f(1.0, 0.99, 0.97) * (specKey * 2.9 + meniscusRim * (0.36 + 0.25 * recedingPin));

  let composed = mix(glassSheet, pearlFill, inside) + glint;
  let outCol = composed / (vec3f(1.0) + composed * 0.22);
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

  // Real hydrodynamic vorticity ω = ∇×u and compression -∇·u locate physical low-pressure cavitation cores
  let vort = (vR.y - vL.y) - (vU.x - vD.x);
  let conv = -((vR.x - vL.x) + (vU.y - vD.y));
  let shearStr = abs(vort) * 3.8 + max(0.0, conv) * 4.2 + length(etaGrad) * 6.5;

  // Bjerknes microbubble filament tree traces real vorticity/pressure ridges converging toward acoustic antinodes
  let ridgeA = smoothstep(0.10, 0.72, shearStr * gain);
  let ridgeB = pow(clamp(abs(etaLap) * 14.0 + abs(field.z) * 2.2, 0.0, 1.4), 1.8);
  let tree = (ridgeA * 0.78 + ridgeB * 0.68) * (0.45 + 0.90 * fftLow + length(vC) * 1.4);

  // Acoustic standing pressure rings directly from real Faraday cavity nodes
  let standing = pow(clamp(abs(eC) * 2.4 + abs(field.w) * 0.4, 0.0, 1.2), 2.0) * (0.28 + 0.42 * fftMid);

  // Rayleigh–Plesset cavitation collapse at real vorticity/acoustic pressure minima -> 15,000 K UV-cyan flash
  let collapseDrive = clamp((0.40 + U.bass * 0.68 + U.hit * 0.90 + fftLow * 0.45) * gain, 0.25, 1.9);
  let corePot = clamp((abs(vort) * 3.2 + max(0.0, -eC) * 2.8 + max(0.0, conv) * 2.6) * gain, 0.0, 2.0);
  let starCore = pow(smoothstep(0.52, 1.45, corePot), 2.6) * 2.8 * collapseDrive;
  let starHalo = pow(smoothstep(0.22, 1.15, corePot), 1.5) * 0.85 * collapseDrive;
  let shockRing = pow(clamp(abs(etaLap) * 18.0 * smoothstep(0.08, 0.55, abs(eC) + length(vC)), 0.0, 1.5), 1.8) * collapseDrive;

  // Expanding shockwave advection in ping-pong feedback
  let prev = textureSample(prevFrame, samp, clamp(uv - vC * 0.008 - etaGrad * 0.012, vec2f(0.001), vec2f(0.999))).rgb;
  let decay = clamp(param(1u), 0.45, 0.84);

  let abyss = vec3f(0.005, 0.012, 0.032) * (1.0 + 0.5 * fftMid) + vec3f(0.01, 0.035, 0.09) * standing;
  let cyanIce = mix(vec3f(0.18, 0.76, 1.0), U.col1.rgb, 0.35);
  let uvViolet = vec3f(0.52, 0.34, 1.0);
  let filaments = cyanIce * (tree * 1.32 + shockRing * 0.75) + uvViolet * (ridgeB * 0.62 + shockRing * 0.58);
  let starLight = cyanIce * starHalo * 1.2 + vec3f(0.96, 0.99, 1.0) * starCore * 1.5;

  let fresh = abyss + filaments + starLight;
  let rawCol = fresh * 0.78 + prev * (decay * 0.38) + plateCol * clamp(param(2u), 0.0, 0.14);
  let outCol = rawCol / (vec3f(1.0) + rawCol * 0.32);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
];

export function findBuiltInPhysicsCartridge(id: string): BuiltInPhysicsCartridge | undefined {
  return BUILTIN_PHYSICS_CARTRIDGES.find((c) => c.id === id);
}
