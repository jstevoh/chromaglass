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

  let sheen = clamp(shearMag * 5.2 + length(vC) * 1.4, 0.0, 1.35);
  let metallic = mix(U.col2.rgb, U.col1.rgb, silk) * (0.14 + sheen * 0.75)
    + U.col0.rgb * (spec * (0.45 + sheen * 0.65) + micro * 0.55);
  let tinted = mix(metallic, metallic * (0.55 + dye * 1.25), clamp(param(2u), 0.0, 1.0));
  let outCol = max(tinted * 0.72 + prev * 0.42, plateCol * clamp(param(3u), 0.0, 0.6));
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
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let dye = textureSample(fluidDye, samp, uv).rgb;

  // Anisotropic strain stretching along velocity direction (Oldroyd-B visual filament model)
  let stretch = max(0.3, param(0u));
  let decay = clamp(param(1u), 0.55, 0.96);
  let advUv = clamp(uv - vel * (0.022 * stretch), vec2f(0.001), vec2f(0.999));
  let prev0 = textureSample(prevFrame, samp, advUv).rgb;
  let dir = normalize(vel + vec2f(1e-4, 0.0));
  let prevA = textureSample(prevFrame, samp, clamp(advUv + dir * px * 2.5, vec2f(0.001), vec2f(0.999))).rgb;
  let prevB = textureSample(prevFrame, samp, clamp(advUv - dir * px * 2.5, vec2f(0.001), vec2f(0.999))).rgb;

  // Sharpen thin taut ridges perpendicular to stretch axis
  let web = max(prev0 * 0.68 + (prevA + prevB) * 0.21, vec3f(0.0));
  let ridge = pow(clamp(abs(field.z) * 2.2 + length(vel) * 1.75 + length(dye) * 0.35, 0.0, 1.0), 1.35);
  let nVal = textureSample(noiseTex, repeatSamp, uv * 2.6 - vel * 0.28).a;
  let strandMask = smoothstep(0.36, 0.48, abs(fract(nVal * 3.8 + field.w * 2.4) - 0.5)) * ridge;

  let strandCol = mix(U.col0.rgb, mix(U.col1.rgb, U.col2.rgb, nVal), clamp(length(vel) * 1.5, 0.0, 1.0));
  let fresh = strandCol * strandMask * (1.15 + U.hit * 0.85) + dye * ridge * 0.24;
  let outCol = min(vec3f(2.4), web * decay + fresh);
  let plateCol = textureSample(plateTex, samp, uv).rgb;
  return vec4f(mix(plateCol, outCol + plateCol * clamp(param(2u), 0.0, 0.5), clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'oobleck-fingers',
    name: 'Shear-Thickening Faraday Relief',
    description: 'Non-Newtonian dark-mercury & bronze fluid locking into beat-driven acoustic ridges and sculptural relief columns under dramatic rim lighting.',
    usesFeedback: true,
    defaultParams: [1.2, 0.75, 0.18, 0.0],
    palette: ['#f59e0b', '#e2e8f0', '#1c120c'],
    wgsl: /* wgsl */ `
fn oobleckHeight(uv: vec2f, vel: vec2f, field: vec4f, drive: f32) -> f32 {
  let p = (uv - 0.5) * vec2f(U.res.x / max(U.res.y, 1.0), 1.0);
  let r = length(p);
  let jam = smoothstep(0.05, 0.55, length(vel) * 2.2 + abs(field.z) * 1.4 + U.bass * 0.55 + U.hit * 0.55);
  let k = 22.0 + 10.0 * drive;
  let faraday = 0.5 + 0.5 * sin(r * k - U.time * 4.5 + field.w * 8.0)
    * cos(p.x * k * 0.72 + vel.y * 5.0) * cos(p.y * k * 0.72 - vel.x * 5.0);
  let crest = pow(clamp(faraday, 0.0, 1.0), 1.6);
  let fingers = smoothstep(0.18, 0.85, crest * (0.45 + 0.85 * jam) + abs(field.z) * 0.75);
  return clamp((fingers * 0.82 + field.w * 0.35) * drive, 0.0, 1.25);
}

fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let stepUv = px * 2.5;
  let field = textureSample(fluidField, samp, uv);
  let vel = textureSample(fluidVel, samp, uv).xy;
  let prevH = textureSample(prevFrame, samp, clamp(uv - vel * 0.004, vec2f(0.001), vec2f(0.999))).a;

  let drive = max(0.3, param(0u));
  let targetH = oobleckHeight(uv, vel, field, drive);
  let h = mix(prevH * 0.84, targetH, 0.38 + U.hit * 0.35);

  // Finite-difference normal of the jammed Faraday relief heightfield
  let fR = textureSample(fluidField, samp, clamp(uv + vec2f(stepUv.x, 0.0), vec2f(0.001), vec2f(0.999)));
  let vR = textureSample(fluidVel, samp, clamp(uv + vec2f(stepUv.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let fU = textureSample(fluidField, samp, clamp(uv + vec2f(0.0, stepUv.y), vec2f(0.001), vec2f(0.999)));
  let vU = textureSample(fluidVel, samp, clamp(uv + vec2f(0.0, stepUv.y), vec2f(0.001), vec2f(0.999))).xy;
  let hR = oobleckHeight(uv + vec2f(stepUv.x, 0.0), vR, fR, drive);
  let hU = oobleckHeight(uv + vec2f(0.0, stepUv.y), vU, fU, drive);

  let nrm = normalize(vec3f((h - hR) * 18.0 + field.x * 2.5, (h - hU) * 18.0 + field.y * 2.5, 0.42));
  let keyDir = normalize(vec3f(0.55, 0.62, 0.56));
  let rimDir = normalize(vec3f(-0.72, -0.45, 0.52));
  let diff = max(0.0, dot(nrm, keyDir));
  let specKey = pow(max(0.0, dot(nrm, keyDir)), 18.0);
  let specRim = pow(max(0.0, dot(nrm, rimDir)), 7.0);
  let fresnel = pow(1.0 - max(0.0, nrm.z), 2.4);

  let baseDark = U.col2.rgb * (0.28 + h * 1.15) + U.col0.rgb * (diff * h * 0.45);
  let bronze = U.col0.rgb * (specRim * 1.35 + fresnel * (0.35 + h * 1.25));
  let chrome = U.col1.rgb * (specKey * 2.1 + pow(fresnel, 2.0) * 0.45);
  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let outCol = baseDark + bronze + chrome + plateCol * clamp(param(2u), 0.0, 0.45);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), h);
}
`,
  },
  {
    id: 'active-nematics',
    name: 'Active Nematic Liquid Crystal',
    description: 'Crossed-polarizer Schlieren microscopy with velvety black 4-brush extinction crosses, electric birefringent domains, and gliding topological defects driven by fluid shear.',
    usesFeedback: false,
    defaultParams: [1.1, 2.6, 0.15, 0.0],
    palette: ['#3b82f6', '#f59e0b', '#ef4444'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let n0 = textureSample(noiseTex, repeatSamp, uv * 1.4 - vel * 0.14 + vec2f(U.time * 0.01, 0.0));
  let n1 = textureSample(noiseTex, repeatSamp, uv * 2.1 + vel * 0.12 - vec2f(0.0, U.time * 0.012));

  // Smooth nematic Q-tensor director coupled to fluid shear & low-frequency coarse noise
  let qx = (n0.a - 0.5) * 1.4 + vel.x * 2.2 + field.x * 1.4;
  let qy = (n1.a - 0.5) * 1.4 + vel.y * 2.2 + field.y * 1.4;
  let order = clamp(length(vec2f(qx, qy)) * max(0.3, param(0u)), 0.0, 1.5);
  let theta = 0.5 * atan2(qy, qx);

  // Crossed-polarizer transmittance: sin²(2θ - φ) produces classic 4-brush Schlieren crosses
  let polAngle = U.time * 0.08 + U.barPhase * 0.4;
  let brushes = sin(2.0 * theta - polAngle);
  let extinct = brushes * brushes;

  // Optical retardance δ gives smooth Michel-Lévy birefringent interference spectrum
  let retard = (order * 2.1 + field.w * 2.6 + U.mid * 0.45) * max(0.8, param(1u));
  let biref = vec3f(
    0.5 + 0.5 * cos(retard),
    0.5 + 0.5 * cos(retard - 2.094),
    0.5 + 0.5 * cos(retard - 4.188)
  );
  let defectCore = exp(-order * 5.5) * (0.45 + 0.55 * U.hit);
  let col = biref * extinct * (0.35 + 0.85 * clamp(order, 0.0, 1.0))
    + U.col1.rgb * defectCore * 0.45;
  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let outCol = col + plateCol * clamp(param(2u), 0.0, 0.5);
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

  // Bragg wavelength λ = n · P · cos(θ) shifted by local shear speed & surface tilt
  let speed = length(vel);
  let tilt = clamp(length(field.xy) * 1.4, 0.0, 0.85);
  let cosTheta = sqrt(max(0.15, 1.0 - tilt * tilt));
  let pitch = (0.72 - speed * 0.35 * max(0.2, param(0u)) + field.w * 0.32 + U.bass * 0.14) * cosTheta;

  // Spectral Bragg band reflectance (morpho blue -> emerald -> molten gold -> violet)
  let phase = pitch * 6.28318 * max(0.4, param(1u)) + U.time * 0.18;
  let opal = vec3f(
    0.5 + 0.5 * cos(phase + 0.2),
    0.5 + 0.5 * cos(phase + 2.15),
    0.5 + 0.5 * cos(phase + 4.05)
  );
  let satin = smoothstep(0.02, 0.45, length(dye.rgb) + speed * 0.9 + abs(field.z));
  let shearRidge = pow(clamp(abs(field.z) * 1.6 + speed * 1.2, 0.0, 1.0), 1.8);
  let plateCol = textureSample(plateTex, samp, uv).rgb;
  let mirror = opal * (0.28 + 0.92 * satin) + U.col2.rgb * shearRidge * (0.45 + 0.4 * U.hit);
  let outCol = mirror * (0.72 + 0.38 * plateCol) + plateCol * clamp(param(2u), 0.0, 0.5);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  // ── Part 2: Frontier / Unsolved Liquid Physics (PLAN 34a-12) ──────────
  {
    id: 'pilot-wave',
    name: 'Pilot-Wave Quantum Walkers',
    description: 'Hydrodynamic quantum analogs (Couder–Bush): bouncing droplets surf their own decaying Faraday standing-wave interference field, carving glowing Bessel quantum corrals and caustics.',
    usesFeedback: true,
    defaultParams: [1.15, 0.84, 0.22, 0.0],
    palette: ['#38bdf8', '#fbbf24', '#080e1f'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let aspect = U.res.x / max(U.res.y, 1.0);
  let p = (uv - 0.5) * vec2f(aspect, 1.0);
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  // Faraday memory parameter Γ/Γ_F controls wave decay reach & interference sharpness
  let drive = clamp(param(0u), 0.35, 2.2);
  let memDecay = clamp(param(1u), 0.55, 0.94);
  let waveK = 42.0 + 18.0 * drive;
  let t = U.time;

  var waveSum = 0.0;
  var waveGrad = vec2f(0.0);
  var dropGlow = 0.0;
  var dropSpec = 0.0;

  // 12 coupled bouncing walker droplets orbiting & deflecting with the live fluid flow
  for (var i = 0u; i < 12u; i = i + 1u) {
    let fi = f32(i);
    let ang0 = fi * 2.399963 + t * (0.26 + 0.05 * sin(fi * 1.7));
    let rad = (0.12 + 0.26 * fract(fi * 0.371 + 0.13)) * (0.85 + 0.18 * sin(t * 0.65 + fi * 1.3));
    let basePos = vec2f(cos(ang0) * rad * aspect * 0.72, sin(ang0) * rad * 0.88);
    let wUv = clamp(basePos / vec2f(aspect, 1.0) + 0.5, vec2f(0.02), vec2f(0.98));
    let wVel = textureSample(fluidVel, samp, wUv).xy;
    let walker = basePos + wVel * 0.12 + vec2f(sin(t * 1.4 + fi * 2.1), cos(t * 1.1 + fi * 1.9)) * 0.025;

    let d = p - walker;
    let r = length(d) + 1e-4;
    let env = exp(-r * (4.8 / drive)) / (1.0 + r * 6.5);
    let phase = r * waveK - t * 6.2 - fi * 1.15 - U.beatPos * 3.14159;
    let w = cos(phase) * env;
    waveSum += w;
    waveGrad += (d / r) * (-sin(phase) * waveK * env);

    // Bouncing refractive droplet bead (specular pearl + bounce halo on beat)
    let dropR = 0.015 + 0.005 * U.hit;
    let core = smoothstep(dropR * 1.35, dropR * 0.2, r);
    let rim = smoothstep(dropR * 2.6, dropR * 0.7, r) * (1.0 - core);
    dropGlow += rim * (0.65 + 0.55 * U.bass);
    dropSpec += core * (1.35 + 0.6 * U.hit);
  }

  let hWave = waveSum * 0.55 + field.w * 0.45;
  let caust = pow(clamp(abs(waveSum) * 1.45 + length(waveGrad) * 0.014, 0.0, 1.4), 1.65);
  let rings = smoothstep(0.18, 0.92, abs(sin(hWave * 5.2 + U.beatPos * 1.57)));

  let advUv = clamp(uv - vel * 0.009, vec2f(0.001), vec2f(0.999));
  let prev = textureSample(prevFrame, samp, advUv).rgb;

  let deep = U.col2.rgb * (0.45 + 0.55 * smoothstep(0.0, 0.8, length(vel) + abs(field.z)));
  let interference = mix(U.col0.rgb, U.col1.rgb, clamp(0.5 + 0.5 * waveSum, 0.0, 1.0)) * (caust * 0.78 + rings * 0.26);
  let walkers = vec3f(1.0, 0.97, 0.90) * dropSpec + U.col1.rgb * dropGlow * 0.95;
  let fresh = deep + interference + walkers;
  let outCol = max(fresh * 0.74 + prev * (memDecay * 0.58), plateCol * clamp(param(2u), 0.0, 0.55));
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
  let s = px * 2.5;
  let vC = textureSample(fluidVel, samp, uv).xy;
  let vR = textureSample(fluidVel, samp, clamp(uv + vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let vL = textureSample(fluidVel, samp, clamp(uv - vec2f(s.x, 0.0), vec2f(0.001), vec2f(0.999))).xy;
  let vU = textureSample(fluidVel, samp, clamp(uv + vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).xy;
  let vD = textureSample(fluidVel, samp, clamp(uv - vec2f(0.0, s.y), vec2f(0.001), vec2f(0.999))).xy;

  let field = textureSample(fluidField, samp, uv);
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  // Skew-symmetric perpendicular Laplacian: ν_o ∇²u⊥ = (-∇²v_y, +∇²v_x)
  let lapV = (vR + vL + vU + vD) - 4.0 * vC;
  let oddForce = vec2f(-lapV.y, lapV.x) * (16.0 * max(0.3, param(0u)));

  // Boundary normal & strictly +90° rotated chiral tangent (one-way topological wave guide)
  let gradN = field.xy + vec2f(vR.x - vL.x, vU.y - vD.y) * 0.65;
  let edgeStrength = smoothstep(0.03, 0.52, length(gradN) * 2.1 + abs(field.z) * 1.9);
  let tangent = normalize(vec2f(-gradN.y, gradN.x) + vec2f(1e-4, 0.0));

  // Unidirectional chiral transport along boundary tangent (zero back-scatter)
  let chiralShift = tangent * (0.014 * max(0.35, param(0u))) + vC * 0.008;
  let prevChiral = textureSample(prevFrame, samp, clamp(uv - chiralShift, vec2f(0.001), vec2f(0.999))).rgb;

  // Phase-locked chiral ripples racing one-way around each fluid contour
  let arcCoord = dot(uv - 0.5, tangent) * 34.0 + field.w * 14.0 - U.time * 4.8 - U.beatPos * 3.14159;
  let chiralCrest = pow(0.5 + 0.5 * sin(arcCoord + length(oddForce) * 2.2), 2.6);
  let innerSwirl = smoothstep(0.04, 0.85, length(oddForce) * 0.7 + length(vC) * 0.8);

  let obsidian = U.col2.rgb * (0.5 + 0.5 * innerSwirl);
  let emerald = U.col0.rgb * (edgeStrength * (0.55 + 0.9 * chiralCrest) + innerSwirl * 0.28);
  let goldRim = U.col1.rgb * (pow(edgeStrength, 2.0) * chiralCrest * (1.2 + 0.75 * U.hit));

  let decay = clamp(param(1u), 0.55, 0.94);
  let fresh = obsidian + emerald + goldRim;
  let outCol = min(vec3f(2.2), fresh * 0.64 + prevChiral * (decay * 0.68) + plateCol * clamp(param(2u), 0.0, 0.45));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'contact-pearls',
    name: 'Contact-Line Pinning & Pearling',
    description: 'Dynamic wetting hysteresis (De Gennes): advancing fronts surge while pinned receding tails stretch into thin capillary bridges and snap via Plateau–Rayleigh instability into refracting glass pearls.',
    usesFeedback: true,
    defaultParams: [1.1, 0.82, 0.28, 0.0],
    palette: ['#f8fafc', '#38bdf8', '#f59e0b'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let dye = textureSample(fluidDye, samp, uv).rgb;
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  // Micro-roughness pinning-site map on the glass cover plate
  let pinMap = textureSample(noiseTex, repeatSamp, uv * 6.5).b;
  let pinFine = textureSample(noiseTex, repeatSamp, uv * 19.0 + vec2f(0.31, 0.17)).r;
  let prevWet = textureSample(prevFrame, samp, clamp(uv - vel * 0.005, vec2f(0.001), vec2f(0.999))).a;

  // Advancing vs. receding contact-angle hysteresis (θ_a > θ_r)
  let flowNorm = dot(vel, field.xy);
  let hyster = max(0.25, param(0u));
  let pinned = smoothstep(0.28, 0.78, pinMap) * (0.48 + 0.52 * abs(field.z));
  let receding = clamp(-flowNorm * 3.5 + abs(field.z) * 1.4, 0.0, 1.0);

  // Plateau-Rayleigh capillary necking pinches receding ligaments into discrete glossy pearls
  let neckPhase = (uv.x * 44.0 + uv.y * 36.0) * hyster + field.w * 12.0 - U.time * 1.6;
  let pearlTrain = smoothstep(0.54, 0.94, 0.5 + 0.5 * sin(neckPhase) * cos(neckPhase * 0.73 + pinFine * 4.2));
  let pearlHeight = clamp(pearlTrain * (0.38 + receding * 0.95) * (0.55 + pinned * 0.85) + field.w * 0.45, 0.0, 1.25);
  let wet = mix(prevWet * clamp(param(1u), 0.55, 0.92), pearlHeight, 0.42 + U.hit * 0.25);

  // Glossy meniscus normal + chromatic glass-bead dispersion (RGB offset refraction of plateTex)
  let wR = textureSample(prevFrame, samp, clamp(uv + vec2f(px.x * 2.5, 0.0), vec2f(0.001), vec2f(0.999))).a;
  let wU = textureSample(prevFrame, samp, clamp(uv + vec2f(0.0, px.y * 2.5), vec2f(0.001), vec2f(0.999))).a;
  let nrm = normalize(vec3f((wet - wR) * 16.0 + field.x * 2.2, (wet - wU) * 16.0 + field.y * 2.2, 0.46));

  let disp = nrm.xy * (0.015 * hyster);
  let refractR = textureSample(plateTex, samp, clamp(uv + disp * 1.18, vec2f(0.001), vec2f(0.999))).r;
  let refractG = textureSample(plateTex, samp, clamp(uv + disp * 1.00, vec2f(0.001), vec2f(0.999))).g;
  let refractB = textureSample(plateTex, samp, clamp(uv + disp * 0.82, vec2f(0.001), vec2f(0.999))).b;
  let refracted = vec3f(refractR, refractG, refractB);

  let keyDir = normalize(vec3f(0.55, 0.62, 0.56));
  let rimDir = normalize(vec3f(-0.68, -0.42, 0.60));
  let specKey = pow(max(0.0, dot(nrm, keyDir)), 32.0);
  let specRim = pow(max(0.0, dot(nrm, rimDir)), 12.0);
  let fresnel = pow(1.0 - max(0.0, nrm.z), 3.0);

  let glassTint = mix(U.col1.rgb, U.col2.rgb, clamp(pinMap + U.mid * 0.35, 0.0, 1.0));
  let pearlBody = refracted * (0.50 + 0.85 * wet) + dye * wet * 0.25;
  let highlights = U.col0.rgb * (specKey * 2.0 + fresnel * 0.6) + glassTint * (specRim * 1.2 + fresnel * wet * 0.9);
  let outCol = pearlBody * 0.72 + highlights + plateCol * clamp(param(2u), 0.0, 0.5);
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), wet);
}
`,
  },
  {
    id: 'sonoluminescence',
    name: 'Sonoluminescence & Cavitation',
    description: 'Star-in-a-Jar acoustic cavitation: sub-bass pressure waves self-assemble microbubbles into branching Bjerknes Lichtenberg trees that collapse on beat drops in 15,000 K UV-cyan flashes and shockwave rings.',
    usesFeedback: true,
    defaultParams: [1.2, 0.86, 0.16, 0.0],
    palette: ['#e0f2fe', '#38bdf8', '#020617'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let aspect = U.res.x / max(U.res.y, 1.0);
  let p = (uv - 0.5) * vec2f(aspect, 1.0);
  let vel = textureSample(fluidVel, samp, uv).xy;
  let field = textureSample(fluidField, samp, uv);
  let plateCol = textureSample(plateTex, samp, uv).rgb;

  // Live acoustic FFT pressure standing wave coupled to sub-bass & mid spectrum
  let rad = length(p);
  let fftLow = textureSample(audioTex, samp, vec2f(clamp(rad * 0.45, 0.02, 0.35), 0.25)).r;
  let fftMid = textureSample(audioTex, samp, vec2f(clamp(0.35 + rad * 0.4, 0.25, 0.85), 0.25)).r;
  let gain = max(0.35, param(0u));

  // Bjerknes acoustic radiation forces assemble bubbles into dendritic Lichtenberg streamers
  let warpUv = uv * 3.4 - vel * 0.22 + field.xy * 0.18 + vec2f(U.time * 0.02, -U.time * 0.015);
  let n1 = textureSample(noiseTex, repeatSamp, warpUv).b;
  let n2 = textureSample(noiseTex, repeatSamp, warpUv * 2.3 + vec2f(n1 * 0.45, -n1 * 0.38)).r;
  let n3 = textureSample(noiseTex, repeatSamp, warpUv * 5.2 - vel * 0.3).g;

  let branchA = 1.0 - abs(n1 * 2.0 - 1.0);
  let branchB = 1.0 - abs(n2 * 2.0 - 1.0);
  let tree = pow(clamp(branchA * 0.65 + branchB * 0.55, 0.0, 1.0), 4.0) * (0.45 + 0.95 * fftLow + length(vel));
  let microBubbles = smoothstep(0.74, 0.98, n3) * (0.32 + tree * 2.4);

  // Rayleigh-Plesset violent radial collapse -> picosecond 15,000 K UV-cyan-white star flashes
  var starFlash = 0.0;
  var shockRings = 0.0;
  let collapseDrive = clamp((U.bass * 0.75 + U.hit * 0.95 + fftLow * 0.55) * gain, 0.0, 2.0);
  for (var i = 0u; i < 6u; i = i + 1u) {
    let fi = f32(i);
    let ang = fi * 1.0472 + U.time * (0.18 + 0.04 * fi);
    let dist = 0.09 + 0.23 * fract(fi * 0.417 + 0.11);
    let node = vec2f(cos(ang) * dist * aspect * 0.75, sin(ang) * dist * 0.85) + vel * 0.08;
    let d = length(p - node) + 1e-4;

    let nodePhase = fract(U.beatPos + fi * 0.1667);
    let flashEnv = exp(-nodePhase * 8.5) * collapseDrive;
    starFlash += (exp(-d * 34.0) * 2.4 + exp(-d * 9.5) * 0.6) * flashEnv;

    let shockR = nodePhase * 0.46;
    let ring = exp(-pow((d - shockR) * 44.0, 2.0)) * (1.0 - nodePhase) * collapseDrive;
    shockRings += ring;
  }

  let prev = textureSample(prevFrame, samp, clamp(uv - vel * 0.008, vec2f(0.001), vec2f(0.999))).rgb;
  let decay = clamp(param(1u), 0.55, 0.93);

  let abyss = U.col2.rgb * (0.7 + 0.6 * fftMid);
  let filaments = U.col1.rgb * (tree * 1.5 + microBubbles * 0.95 + shockRings * 0.9);
  let blackbody = mix(U.col1.rgb, U.col0.rgb, clamp(starFlash, 0.0, 1.0)) * starFlash * 1.35
    + vec3f(0.68, 0.45, 1.0) * min(0.85, shockRings * 0.65);

  let fresh = abyss + filaments + blackbody;
  let outCol = min(vec3f(2.6), fresh * 0.72 + prev * (decay * 0.52) + plateCol * clamp(param(2u), 0.0, 0.45));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
];

export function findBuiltInPhysicsCartridge(id: string): BuiltInPhysicsCartridge | undefined {
  return BUILTIN_PHYSICS_CARTRIDGES.find((c) => c.id === id);
}
