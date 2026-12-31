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
  let lampAng = U.time * 0.12 + U.beatPhase * 0.15;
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
  let web = max(prev0 * 0.65 + (prevA + prevB) * 0.22, vec3f(0.0));
  let ridge = pow(clamp(abs(field.z) * 1.8 + length(vel) * 1.35, 0.0, 1.0), 1.65);
  let nVal = textureSample(noiseTex, repeatSamp, uv * 4.2 - vel * 0.35).b;
  let strandMask = smoothstep(0.46, 0.52, abs(fract(nVal * 4.5 + field.w * 2.2) - 0.5)) * ridge;

  let strandCol = mix(U.col0.rgb, mix(U.col1.rgb, U.col2.rgb, nVal), clamp(length(vel) * 1.6, 0.0, 1.0));
  let fresh = strandCol * strandMask * (0.95 + U.hit * 0.85) + dye * ridge * 0.14;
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
    palette: ['#d97706', '#94a3b8', '#271a12'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let field = textureSample(fluidField, samp, uv);
  let vel = textureSample(fluidVel, samp, uv).xy;
  let prevH = textureSample(prevFrame, samp, uv).a;

  // Shear-thickening nonlinear jamming: high bass/hit + local speed locks ridges upward
  let drive = max(0.2, param(0u));
  let jam = smoothstep(0.18, 0.75, length(vel) * 1.8 + U.bass * 0.65 + U.hit * 0.55);
  let wave = sin(length((uv - 0.5) * 14.0) - U.time * 4.2 + field.w * 6.5) * 0.5 + 0.5;
  let targetH = clamp((abs(field.z) * 1.4 + wave * 0.55) * jam * drive, 0.0, 1.0);
  let h = mix(prevH * 0.86, targetH, 0.28 + U.hit * 0.35);

  // Heightfield specular normal for glossy liquid-mercury columns
  let hR = textureSample(fluidField, samp, clamp(uv + vec2f(px.x * 3.0, 0.0), vec2f(0.001), vec2f(0.999))).w;
  let hU = textureSample(fluidField, samp, clamp(uv + vec2f(0.0, px.y * 3.0), vec2f(0.001), vec2f(0.999))).w;
  let nrm = normalize(vec3f((field.w - hR) * 14.0 + field.x * 2.4, (field.w - hU) * 14.0 + field.y * 2.4, 0.55));
  let keyDir = normalize(vec3f(0.55, 0.65, 0.52));
  let rimDir = normalize(vec3f(-0.7, -0.4, 0.58));
  let specKey = pow(max(0.0, dot(nrm, keyDir)), 24.0);
  let specRim = pow(max(0.0, dot(nrm, rimDir)), 10.0);
  let fresnel = pow(1.0 - max(0.0, nrm.z), 3.0);

  let baseDark = U.col2.rgb * (0.2 + h * 0.9);
  let bronze = U.col0.rgb * (specRim * 0.95 + fresnel * h * 1.15);
  let chrome = U.col1.rgb * (specKey * 1.65);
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
  let n0 = textureSample(noiseTex, repeatSamp, uv * 2.2 - vel * 0.18 + vec2f(U.time * 0.012, 0.0));
  let n1 = textureSample(noiseTex, repeatSamp, uv * 4.4 + vel * 0.14 - vec2f(0.0, U.time * 0.015));

  // Director angle θ(x,y) coupled to fluid velocity & surface normal
  let qx = (n0.b - 0.5) * 1.6 + vel.x * 1.8 + field.x * 1.2;
  let qy = (n1.b - 0.5) * 1.6 + vel.y * 1.8 + field.y * 1.2;
  let order = clamp(length(vec2f(qx, qy)) * max(0.3, param(0u)), 0.0, 1.5);
  let theta = 0.5 * atan2(qy, qx);

  // Crossed-polarizer transmittance: sin²(2θ - φ) produces classic 4-brush Schlieren crosses
  let polAngle = U.time * 0.08 + U.barPhase * 0.4;
  let brushes = sin(2.0 * theta - polAngle);
  let extinct = brushes * brushes;

  // Optical retardance δ gives Michel-Lévy birefringent interference spectrum
  let retard = (order * 2.2 + field.w * 2.8 + U.mid * 0.45) * max(0.8, param(1u));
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
];

export function findBuiltInPhysicsCartridge(id: string): BuiltInPhysicsCartridge | undefined {
  return BUILTIN_PHYSICS_CARTRIDGES.find((c) => c.id === id);
}
