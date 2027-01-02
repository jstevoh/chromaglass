/**
 * Part 1 & 2 Proven Liquid Physics — WebGPU Solver-Driven Cartridges (PLAN 34a-10, 34a-12).
 *
 * All ten shaders run directly inside `WebGPUCartridgePass` on top of the live
 * Hele-Shaw fluid solver's GPU textures (`plateTex`, `fluidVel`, `fluidDye`,
 * `fluidField`, `prevFrame`, `noiseTex`, `faradayEta`, `surfaceHeightTex`,
 * `mixTex`, `nematicQTex`) using `fluidUv(uv)` for exact 1:1 aspect-correct
 * alignment with the circular plate (`plate/lighting.ts` `uvToFluid`).
 *
 * Every cartridge treats `U.col0`, `U.col1`, `U.col2` as the active look's
 * three vivid working harmony colors (fed from `view.harmony` in `draw.ts`
 * with built-in hex fallback), keeping deep obsidian troughs separate so
 * shared cartridges carry distinct jewel identities per look.
 */

import { FRACTAL_TUNNEL_CARTRIDGE } from './fractalTunnelCartridge';

/** A field one built-in lens has to itself, by its name in the pass's fields (gpu/cartridgePass.ts, `PlateFluidFields`). */
export type LensOwnField = 'sonoLight' | 'sonoGlow';

export interface BuiltInPhysicsCartridge {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly usesFeedback: boolean;
  /**
   * The lens's own fields, by the place they stand in while it draws: the last
   * frame's (7) and the noise's (9), which a rebuilt lens never reads. A shader
   * may read sixteen textures and no more on many a machine, and a person's own
   * cartridge needs the free ones for its passes and pictures, so a field only
   * one lens reads takes no place of its own. The lens declares them in its own
   * source, and WGSL lets two names share a place where a shader reads only one.
   */
  readonly ownPlaces?: Readonly<Partial<Record<7 | 9, LensOwnField>>>;
  readonly defaultParams: readonly number[];
  /** True when only slot 0 follows a look's Lens Detail dial and every later slot is sent as written (the tunnel's own dials). */
  readonly detailOnly?: boolean;
  /**
   * The solver field only this lens reads, by its name in `PlateFluidFields`. The pass binds it at 13, where `nematicQTex`
   * is, while this lens is the one drawn. It has no place of its own because a shader may read sixteen textures: the ten
   * in the cartridges' group, four passes (PLAN 34a-30) and two pictures (34a-33) are all of them, and the elastic
   * liquid's, given an eleventh, left a cartridge with the rest of those unable to build. The walking drops are a buffer
   * and not a texture, and stand at 10, where `faradayEta` is, in the same way: their lens reads the shaken dish's waves
   * from the plate's surface, and nothing has to be added to what every cartridge is given.
   */
  readonly ownField?: 'polymerC' | 'walkers';
  readonly palette: readonly [string, string, string];
  readonly wgsl: string;
}

export const BUILTIN_PHYSICS_CARTRIDGES: readonly BuiltInPhysicsCartridge[] = [
  {
    id: 'rheoscopic-mica',
    name: 'Rheoscopic Kalliroscope Mica',
    description: 'Anisotropic microscopic guanine/mica platelets aligned along the live fluid strain tensor (∇u), turning laminar swirls and vortices into jewel-iridescent pearlescent silk.',
    usesFeedback: true,
    defaultParams: [0.88, 0.78, 0.58, 0.22],
    palette: ['#4b2dff', '#00d4c8', '#ffb300'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let fuv = fluidUv(uv);
  let fp = fluidPx() * 2.0;
  let vC = safe2(textureSample(fluidVel, samp, fuv).xy);
  let vR = safe2(textureSample(fluidVel, samp, clamp(fuv + vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))).xy);
  let vL = safe2(textureSample(fluidVel, samp, clamp(fuv - vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))).xy);
  let vU = safe2(textureSample(fluidVel, samp, clamp(fuv + vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))).xy);
  let vD = safe2(textureSample(fluidVel, samp, clamp(fuv - vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))).xy);
  let field = safe4(textureSample(fluidField, samp, fuv));
  let oilPhase = clamp(safe1(sampleOilPhase(fuv)), 0.0, 1.0);

  // Rate-of-strain tensor components (Jeffery-orbit platelet alignment)
  let dvdx = (vR - vL) * 0.5;
  let dvdy = (vU - vD) * 0.5;
  let sxx = dvdx.x;
  let syy = dvdy.y;
  let sxy = 0.5 * (dvdx.y + dvdy.x);
  let vort = dvdx.y - dvdy.x;
  let shearMag = sqrt(max(0.0, (sxx - syy) * (sxx - syy) + 4.0 * sxy * sxy)) + abs(vort) * 0.72;

  // Principal strain angle drives platelet tilt relative to smooth directional studio rim lamp
  let theta = 0.5 * atan2(2.0 * sxy, sxx - syy + 1e-5);
  let lampAng = U.time * 0.16;
  let shearNorm = tanh(shearMag * 4.2 + length(field.xy) * 0.95);
  let nrm = normalize(vec3f(cos(theta) * (0.48 + shearNorm * 1.35), sin(theta) * (0.48 + shearNorm * 1.35), 1.0));
  let lightDir = normalize(vec3f(cos(lampAng) * 0.74, sin(lampAng) * 0.74, 0.66));
  let rimDir = normalize(vec3f(-sin(lampAng) * 0.72, cos(lampAng) * 0.72, 0.58));
  let spec = pow(max(0.0, dot(nrm, lightDir)), 12.0);
  let rimSpec = pow(max(0.0, dot(nrm, rimDir)), 6.0);

  // Dual-scale anisotropic Kalliroscope silk striations along streamlines
  let speed = tanh(length(vC) * 2.2);
  let hBounded = tanh(field.w * 0.85);
  let silkPhase = sin(theta * 1.5 - lampAng + speed * 3.1 + hBounded * 2.4 + oilPhase * 1.8);
  let silk = pow(abs(silkPhase), 1.85);
  let fineRibbon = pow(abs(sin(theta * 3.0 + hBounded * 5.2 - U.time * 0.24)), 3.2);
  let band2 = 0.5 + 0.5 * cos(theta * 2.0 + tanh(field.z) * 2.4 - U.time * 0.18);

  // Fine pearlescent mica platelet sparkle advected in aspect-correct fluid space
  let flowDir = normalize(vC + vec2f(cos(theta), sin(theta)) * 0.15 + vec2f(1e-4, 0.0));
  let perpDir = vec2f(-flowDir.y, flowDir.x);
  let anisoUv = vec2f(dot(fuv - 0.5, flowDir) * 3.4, dot(fuv - 0.5, perpDir) * 11.5);
  let grainUv = anisoUv - vC * 0.14 + vec2f(U.time * 0.015, -U.time * 0.011);
  let sparkle = textureSample(noiseTex, repeatSamp, grainUv).r;
  let micro = smoothstep(0.58, 0.94, sparkle) * (0.16 + shearNorm * 0.42);

  let plateCol = clamp(safe3(textureSample(plateTex, samp, uv).rgb), vec3f(0.0), vec3f(2.0));
  let dye = max(safe3(textureSample(fluidDye, samp, fuv).rgb), vec3f(0.0));
  let prev = max(safe3(textureSample(prevFrame, samp, screenAdvect(uv, vC, 0.008)).rgb), vec3f(0.0));

  // Pure jewel-saturated pearlescent silk driven by active look harmony (no olive mud, no white washout)
  let sheen = clamp(shearNorm * 1.20 + speed * 0.62 + fineRibbon * 0.28, 0.0, 1.45);
  let jewelBase = mix(U.col0.rgb, U.col1.rgb, silk);
  let jewelShift = mix(jewelBase, U.col2.rgb, clamp(band2 * 0.58 + rimSpec * 0.42, 0.0, 1.0));
  let dyePeak = max(dye.r, max(dye.g, dye.b));
  let dyeChroma = dye / max(0.32, dyePeak);
  let dyeWt = clamp(param(2u) * 0.52 * smoothstep(0.08, 0.45, dyePeak), 0.0, 0.52);
  let silkHue = mix(jewelShift, jewelShift * 0.55 + dyeChroma * 0.62, dyeWt);

  let deepTrough = vec3f(0.004, 0.005, 0.014) + U.col0.rgb * 0.028;
  let plateAccent = min(plateCol, vec3f(0.72)) * clamp(param(3u), 0.0, 0.20) * (0.28 + 0.72 * (1.0 - silk * 0.50));
  let specCol = mix(U.col2.rgb, vec3f(1.0, 0.96, 0.90), 0.22);
  let fresh = deepTrough
    + silkHue * (0.08 + sheen * (0.72 + 0.56 * silk + 0.28 * fineRibbon))
    + specCol * (spec * (0.48 + sheen * 0.55) + micro * 0.30)
    + plateAccent;

  let rawCol = mix(prev * 0.86, fresh, 0.42);
  let peak = max(rawCol.r, max(rawCol.g, rawCol.b));
  let outCol = rawCol * (1.0 / (1.0 + peak * 0.26));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'schlieren-optics',
    name: 'Color-Grid Schlieren Optics',
    description: 'Virtual knife-edge & color-grid focal-plane filter turning invisible refractive-index gradients (∇n from surface height, velocity heat, and pressure) into razor-sharp prism-colored ribbons.',
    usesFeedback: true,
    defaultParams: [1.55, 0.72, 0.16, 0.0],
    palette: ['#ff7b00', '#00d4c8', '#e0119d'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let fuv = fluidUv(uv);
  let fp1 = fluidPx() * 1.5;
  let fp2 = fluidPx() * 3.8;
  let fieldC = safe4(textureSample(fluidField, samp, fuv));
  let velC = safe4(textureSample(fluidVel, samp, fuv));
  let dye = max(safe3(textureSample(fluidDye, samp, fuv).rgb), vec3f(0.0));

  // Multi-scale optical ray deflection (fine filaments + broad thermal plumes)
  let fR = safe4(textureSample(fluidField, samp, clamp(fuv + vec2f(fp1, 0.0), vec2f(0.002), vec2f(0.998))));
  let fL = safe4(textureSample(fluidField, samp, clamp(fuv - vec2f(fp1, 0.0), vec2f(0.002), vec2f(0.998))));
  let fU = safe4(textureSample(fluidField, samp, clamp(fuv + vec2f(0.0, fp1), vec2f(0.002), vec2f(0.998))));
  let fD = safe4(textureSample(fluidField, samp, clamp(fuv - vec2f(0.0, fp1), vec2f(0.002), vec2f(0.998))));

  let bR = safe4(textureSample(fluidField, samp, clamp(fuv + vec2f(fp2, 0.0), vec2f(0.002), vec2f(0.998))));
  let bL = safe4(textureSample(fluidField, samp, clamp(fuv - vec2f(fp2, 0.0), vec2f(0.002), vec2f(0.998))));
  let bU = safe4(textureSample(fluidField, samp, clamp(fuv + vec2f(0.0, fp2), vec2f(0.002), vec2f(0.998))));
  let bD = safe4(textureSample(fluidField, samp, clamp(fuv - vec2f(0.0, fp2), vec2f(0.002), vec2f(0.998))));

  // Oil-water refractive index jump adds crisp Schlieren boundaries
  let oR = safe1(sampleOilPhase(fuv + vec2f(fp1, 0.0)));
  let oL = safe1(sampleOilPhase(fuv - vec2f(fp1, 0.0)));
  let oU = safe1(sampleOilPhase(fuv + vec2f(0.0, fp1)));
  let oD = safe1(sampleOilPhase(fuv - vec2f(0.0, fp1)));
  let dOil = vec2f(oR - oL, oU - oD) * 2.4;

  let gain = clamp(param(0u), 0.45, 2.2);
  let dHfine = vec2f(fR.w - fL.w, fU.w - fD.w);
  let dHbroad = vec2f(bR.w - bL.w, bU.w - bD.w);
  let grad = (fieldC.xy * 0.78 + dHfine * 2.35 + dHbroad * 1.15 + velC.xy * 0.92 + dOil) * gain;
  let defl = tanh(length(grad) * 0.64);
  let ang = atan2(grad.y, grad.x);

  // Vivid multi-band color-grid focal-plane filter driven by deflection angle & active look harmony
  let w0 = pow(max(0.0, cos(ang - 0.25)), 1.55);
  let w1 = pow(max(0.0, cos(ang - 2.35)), 1.55);
  let w2 = pow(max(0.0, cos(ang + 1.85)), 1.55);
  let harmonic = U.col0.rgb * w0 + U.col1.rgb * w1 + U.col2.rgb * w2;
  let prism = vec3f(
    0.5 + 0.5 * cos(ang * 1.8 + defl * 4.2 + U.time * 0.20),
    0.5 + 0.5 * cos(ang * 1.8 + defl * 4.2 + U.time * 0.20 - 2.094),
    0.5 + 0.5 * cos(ang * 1.8 + defl * 4.2 + U.time * 0.20 - 4.188)
  );
  // Color-grid striped focal mask creates razor-sharp optical Schlieren bands
  let gridLines = 0.68 + 0.36 * cos(defl * 7.5 - ang * 2.0 - U.time * 0.42);
  let spectral = mix(harmonic * 1.32, prism * 1.18, 0.40) * gridLines;

  // Fine shadowgraph Laplacian filaments & thermal caustic ridges
  let lapFine = abs((fR.w + fL.w + fU.w + fD.w) - 4.0 * fieldC.w) * 6.4 * gain;
  let lapBroad = abs((bR.w + bL.w + bU.w + bD.w) - 4.0 * fieldC.w) * 3.8 * gain;
  let shock = pow(tanh(lapFine * 0.52), 1.95) * 0.78 + pow(tanh(lapBroad * 0.46), 2.1) * 0.44 + pow(tanh(abs(fieldC.z) * 0.56), 2.0) * 0.48;

  // Deep obsidian dark-field ground with razor-sharp jewel refractive plumes
  let knifeEdge = smoothstep(0.06, 0.70, defl) * (0.88 + 0.14 * U.level);
  let obsidian = vec3f(0.004, 0.006, 0.014) + dye * 0.08;
  let rimHue = mix(spectral, vec3f(1.0, 0.97, 0.92), 0.34);
  let schlieren = obsidian + spectral * knifeEdge * 1.85 + rimHue * shock * 0.76;

  let plateCol = clamp(safe3(textureSample(plateTex, samp, uv).rgb), vec3f(0.0), vec3f(2.0));
  let prev = max(safe3(textureSample(prevFrame, samp, screenAdvect(uv, velC.xy, 0.005)).rgb), vec3f(0.0));
  let fresh = schlieren + plateCol * clamp(param(2u), 0.0, 0.20) * (0.30 + 0.70 * knifeEdge);
  let rawCol = mix(prev * 0.91, fresh, 0.26);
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
  let q = p * 5.6 - vel * 2.4 + vec2f(sin(p.y * 4.3 + t * 0.45), cos(p.x * 3.9 - t * 0.38)) * 0.55;
  let w1 = sin(q.x * 1.65 + sin(q.y * 1.95 + h * 3.6) + t * 0.35);
  let w2 = cos(q.y * 2.35 - cos(q.x * 2.15 - h * 3.1) - t * 0.28);
  let w3 = sin((q.x + q.y) * 3.2 + w1 * 1.85 - w2 * 1.45);
  return w1 * 0.48 + w2 * 0.34 + w3 * 0.28;
}

fn cartridge(uv: vec2f) -> vec4f {
  let aspect = U.res.x / max(U.res.y, 1.0);
  let p = (uv - 0.5) * vec2f(aspect, 1.0);
  let px = vec2f(1.0) / max(U.res, vec2f(64.0));
  let fuv = fluidUv(uv);
  let fp = fluidPx() * 1.8;

  // Smoothly sample fluid fields (bounded tanh on field.w prevents Nyquist static when ferroLabyrinth is active)
  let vel = safe2(textureSample(fluidVel, samp, fuv).xy);
  let fieldC = safe4(textureSample(fluidField, samp, fuv));
  let fieldAvg = (fieldC * 2.0
    + safe4(textureSample(fluidField, samp, clamp(fuv + vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))))
    + safe4(textureSample(fluidField, samp, clamp(fuv - vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))))
    + safe4(textureSample(fluidField, samp, clamp(fuv + vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))))
    + safe4(textureSample(fluidField, samp, clamp(fuv - vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))))) / 6.0;
  let hSmooth = tanh(fieldAvg.w * 0.55);
  let zSmooth = tanh(fieldAvg.z * 0.70);
  let dye = max(safe3(textureSample(fluidDye, samp, fuv).rgb), vec3f(0.0));
  let plateCol = clamp(safe3(textureSample(plateTex, samp, uv).rgb), vec3f(0.0), vec3f(2.0));

  // Anisotropic Oldroyd-B feedback stretching strictly along the velocity eigenvector
  let stretch = max(0.35, param(0u));
  let decay = clamp(param(1u), 0.55, 0.88);
  let advUv = screenAdvect(uv, vel, 0.016 * stretch);
  let prev0 = max(safe3(textureSample(prevFrame, samp, advUv).rgb), vec3f(0.0));
  let dir = normalize(vel + vec2f(1e-4, 0.0));
  let prevA = max(safe3(textureSample(prevFrame, samp, clamp(advUv + dir * px * 2.0, vec2f(0.001), vec2f(0.999))).rgb), vec3f(0.0));
  let prevB = max(safe3(textureSample(prevFrame, samp, clamp(advUv - dir * px * 2.0, vec2f(0.001), vec2f(0.999))).rgb), vec3f(0.0));
  let web = prev0 * 0.58 + (prevA + prevB) * 0.21;

  // Crisp gossamer filaments braided by melodic & shear phase
  let musicShift = U.treble * 1.6 + U.mid * 0.9;
  let s1 = polymerStream(p, clamp(vel, vec2f(-1.5), vec2f(1.5)), hSmooth, U.time + musicShift * 0.25);
  let s2 = polymerStream(p * 1.52 + vec2f(0.7, -0.4), clamp(vel * 1.25, vec2f(-1.8), vec2f(1.8)), hSmooth + zSmooth * 0.45, U.time * 1.15 - musicShift * 0.2);
  let threadA = pow(max(0.0, 1.0 - abs(sin(s1 * 3.14159))), 7.5);
  let threadB = pow(max(0.0, 1.0 - abs(sin(s2 * 3.14159))), 9.5);
  let veil = pow(max(0.0, 1.0 - abs(sin(s1 * 3.14159))), 2.4) * 0.24;

  let strain = smoothstep(0.04, 0.82, abs(zSmooth) * 2.2 + tanh(length(vel) * 1.8) * 1.45 + tanh(length(fieldAvg.xy) * 1.5) * 1.15);
  let filament = (threadA * 0.90 + threadB * 0.80 + veil) * (0.32 + 0.92 * strain);

  // Rich multi-hue strand color across all three look harmony colors + live dye tint
  let hueMixA = clamp(0.5 + 0.5 * sin(s1 * 2.4 + U.treble * 3.14), 0.0, 1.0);
  let hueMixB = clamp(0.5 + 0.5 * cos(s2 * 2.6 + tanh(length(vel)) * 2.2), 0.0, 1.0);
  let strandCol = mix(mix(U.col0.rgb, U.col1.rgb, hueMixA), U.col2.rgb, hueMixB * 0.78);
  let richStrand = mix(strandCol, strandCol * 0.58 + dye * 0.82, 0.32);
  let hotCore = mix(U.col2.rgb, vec3f(1.0, 0.96, 0.92), 0.52) * (threadA * threadB * 2.1 + pow(threadA, 2.2) * 0.32) * (0.4 + 0.8 * strain);
  let velvetBg = vec3f(0.008, 0.005, 0.016) + dye * (0.14 + 0.20 * strain);
  let fresh = velvetBg + richStrand * filament * (1.32 + U.mid * 0.25 + U.bass * 0.18) + hotCore;

  let combined = mix(web * decay, fresh, 0.46);
  let peak = max(combined.r, max(combined.g, combined.b));
  let outCol = combined * (1.0 / (1.0 + peak * 0.32));
  return vec4f(mix(plateCol, outCol + plateCol * clamp(param(2u), 0.0, 0.36), clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'oobleck-fingers',
    name: 'Shear-Thickening Faraday Relief',
    description: 'Solver-coupled Wyart–Cates shear-thickening & non-Newtonian speaker-cone Faraday fingers: live rate-of-strain jamming and acoustic standing waves erupt into sculpted 3D liquid tendrils.',
    usesFeedback: true,
    defaultParams: [1.45, 0.78, 0.14, 0.0],
    palette: ['#ffb300', '#ff3d81', '#00d4c8'],
    wgsl: /* wgsl */ `
fn oobleckRelief(fuv: vec2f, fp: f32, drive: f32) -> f32 {
  let u0 = clamp(fuv, vec2f(0.002), vec2f(0.998));
  let vC = safe2(textureSample(fluidVel, samp, u0).xy);
  let vR = safe2(textureSample(fluidVel, samp, clamp(u0 + vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))).xy);
  let vL = safe2(textureSample(fluidVel, samp, clamp(u0 - vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))).xy);
  let vU = safe2(textureSample(fluidVel, samp, clamp(u0 + vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))).xy);
  let vD = safe2(textureSample(fluidVel, samp, clamp(u0 - vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))).xy);
  let field = safe4(textureSample(fluidField, samp, u0));

  // Wyart–Cates shear-rate invariant + Faraday standing waves + oil domes
  let dvdx = (vR - vL) * 0.5;
  let dvdy = (vU - vD) * 0.5;
  let sxx = dvdx.x;
  let syy = dvdy.y;
  let sxy = 0.5 * (dvdx.y + dvdy.x);
  let shearRate = sqrt(max(0.0, (sxx - syy) * (sxx - syy) + 4.0 * sxy * sxy)) + abs(dvdx.y - dvdy.x) * 0.65;

  let eta = safe1(sampleFaradayEta(u0));
  let oilH = clamp(safe1(sampleSurfaceH(u0)) * 520.0, 0.0, 1.0);
  let oilP = clamp(safe1(sampleOilPhase(u0)), 0.0, 1.0);
  let faradayPos = tanh(abs(eta) * 28.0);
  let meniscusGrad = tanh(length(field.xy) * 2.2);
  let speedDrive = tanh(length(vC) * 2.6);

  // Smooth speaker-cone Chladni/Faraday standing ridges & plump undulating glossy domes (no crumpled noise)
  let pc = (u0 - 0.5) * 6.2;
  let rad = length(pc);
  let ang = atan2(pc.y, pc.x);
  let t = U.time * 0.82;
  let coneWave = 0.5 + 0.5 * cos(rad * 4.2 - t * 2.1 + sin(ang * 5.0 + t * 0.45) * 0.85 + eta * 10.0);
  let domeA = 0.5 + 0.5 * sin(pc.x * 1.65 - vC.x * 1.9 + sin(pc.y * 1.55 + t * 0.55) * 0.95);
  let domeB = 0.5 + 0.5 * cos(pc.y * 1.75 - vC.y * 1.9 - cos(pc.x * 1.45 - t * 0.48) * 0.95);
  let plumpLobes = smoothstep(0.18, 0.88, domeA * 0.52 + domeB * 0.48);
  let standingRidges = pow(coneWave, 1.75) * (0.42 + 0.48 * faradayPos + 0.32 * U.bass);

  // Wyart–Cates discontinuous shear-thickening transition: plump jammed liquid fingers rising from glossy dark pool
  let r = (shearRate * 4.8 + speedDrive * 1.05 + faradayPos * 1.35 + meniscusGrad * 0.95 + oilP * 0.82 + plumpLobes * 0.78 + standingRidges * 0.58 + U.bass * 0.35 + U.hit * 0.24) * drive;
  let r2 = r * r;
  let fJam = (r2 * r2) / (1.0 + r2 * r2);

  let h = fJam * (0.28 + 0.56 * plumpLobes + 0.48 * standingRidges + 0.38 * faradayPos + 0.30 * oilH)
    + tanh(abs(field.z) * 1.05) * 0.20;
  return clamp(h * clamp(drive, 0.5, 1.65), 0.0, 1.45);
}

fn cartridge(uv: vec2f) -> vec4f {
  let fuv = fluidUv(uv);
  let fp = fluidPx() * 2.4;
  let field = safe4(textureSample(fluidField, samp, fuv));
  let vel = safe2(textureSample(fluidVel, samp, fuv).xy);
  let dye = max(safe3(textureSample(fluidDye, samp, fuv).rgb), vec3f(0.0));
  let oilP = clamp(safe1(sampleOilPhase(fuv)), 0.0, 1.0);
  let prevSample = safe4(textureSample(prevFrame, samp, screenAdvect(uv, vel, 0.004)));
  let prevH = clamp(prevSample.a, 0.0, 1.45);

  let drive = max(0.45, param(0u));
  let targetH = oobleckRelief(fuv, fp, drive);
  let h = mix(prevH * 0.78, targetH, 0.40 + U.hit * 0.12);

  // Smooth central-difference 3D surface normal + ambient occlusion from neighbor height
  let hR = oobleckRelief(fuv + vec2f(fp, 0.0), fp, drive);
  let hL = oobleckRelief(fuv - vec2f(fp, 0.0), fp, drive);
  let hU = oobleckRelief(fuv + vec2f(0.0, fp), fp, drive);
  let hD = oobleckRelief(fuv - vec2f(0.0, fp), fp, drive);
  let slopeVec = vec2f((hL - hR) * 11.0 + field.x * 1.4, (hD - hU) * 11.0 + field.y * 1.4);
  let nrm = normalize(vec3f(slopeVec, 0.36));
  let lap = (hR + hL + hU + hD) * 0.25 - h;
  let ao = clamp(1.0 - max(0.0, lap) * 3.8, 0.25, 1.0);

  // Wet studio 3-point specular lighting on sculpted non-Newtonian liquid enamel fingers
  let lAng = U.time * 0.16;
  let keyDir = normalize(vec3f(0.55 * cos(lAng) + 0.35, 0.62, 0.56));
  let rimDir = normalize(vec3f(-0.76, -0.44, 0.46));
  let fillDir = normalize(vec3f(-0.32, 0.72, 0.61));
  let diffKey = max(0.0, dot(nrm, keyDir));
  let diffFill = max(0.0, dot(nrm, fillDir));
  let specKey = pow(max(0.0, dot(nrm, keyDir)), 44.0);
  let specBroad = pow(max(0.0, dot(nrm, keyDir)), 8.0);
  let specRim = pow(max(0.0, dot(nrm, rimDir)), 7.0);
  let fresnel = pow(max(0.0, 1.0 - max(0.0, nrm.z)), 2.2);

  // Clean jewel liquid-enamel separation: obsidian-indigo dish pool vs vivid magenta, ultramarine & teal fingers (no beige mud)
  let relief = smoothstep(0.18, 0.76, h);
  let domePeak = smoothstep(0.42, 0.92, h);
  let obsidianPool = vec3f(0.006, 0.008, 0.024) + U.col0.rgb * (0.08 + 0.16 * (1.0 - relief)) + dye * 0.08;
  let fingerEnamel = mix(U.col0.rgb, U.col1.rgb, smoothstep(0.12, 0.72, relief * 0.75 + domePeak * 0.45));
  let fingerBody = mix(fingerEnamel, U.col2.rgb, clamp(fresnel * 0.68 + oilP * 0.32, 0.0, 1.0));

  let body = obsidianPool * (0.45 + 0.55 * ao)
    + fingerBody * ao * (0.14 + pow(diffKey, 1.25) * relief * 1.45 + diffFill * relief * 0.42);
  let rimGlow = mix(U.col2.rgb, U.col1.rgb, 0.35) * (specRim * 1.65 * (0.28 + relief) + fresnel * (0.26 + relief * 1.15));
  let wetSpec = mix(U.col2.rgb, vec3f(1.0, 0.98, 1.0), 0.42) * (specKey * 1.85 * (0.35 + relief) + specBroad * 0.24 * relief);

  let plateCol = clamp(safe3(textureSample(plateTex, samp, uv).rgb), vec3f(0.0), vec3f(2.0));
  let freshCol = body + rimGlow + wetSpec + min(plateCol, vec3f(0.8)) * clamp(param(2u), 0.0, 0.14) * relief;
  let smoothed = mix(max(prevSample.rgb, vec3f(0.0)) * 0.80, freshCol, 0.46);
  let peak = max(smoothed.r, max(smoothed.g, smoothed.b));
  let outCol = smoothed * (1.0 / (1.0 + peak * 0.28));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), h);
}
`,
  },
  {
    id: 'active-nematics',
    name: 'Active Nematic Liquid Crystal',
    description: 'Solver-coupled 2D Beris–Edwards Q-tensor Schlieren microscopy: velvety black 4-brush extinction crosses, globally vibrant Michel–Lévy birefringent domains, and live ±1/2 topological defects.',
    usesFeedback: true,
    defaultParams: [1.22, 2.85, 0.16, 0.0],
    palette: ['#4b2dff', '#ffb300', '#ff007f'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let fuv = fluidUv(uv);
  let p = (fuv - 0.5) * 2.4;
  let vel = safe2(textureSample(fluidVel, samp, fuv).xy);
  let field = safe4(textureSample(fluidField, samp, fuv));
  let dye = max(safe3(textureSample(fluidDye, samp, fuv).rgb), vec3f(0.0));
  let t = U.time;

  var qx: f32 = 0.0;
  var qy: f32 = 0.0;
  var order: f32 = 0.0;
  var qCharge: f32 = 0.0;

  if ((u32(U.flags) & 32u) != 0u) {
    let qData = safe4(sampleNematicQ(fuv));
    qx = qData.x + vel.x * 0.24 + field.x * 0.16;
    qy = qData.y + vel.y * 0.24 + field.y * 0.16;
    order = clamp(max(qData.z, length(vec2f(qx, qy))) * 2.15 * max(0.35, param(0u)), 0.0, 1.60);
    qCharge = qData.w;
  } else {
    let w = p * 3.0 - vel * 1.45 + field.xy * 0.60;
    let a1 = sin(w.x * 1.35 + cos(w.y * 1.45 - t * 0.24)) + 0.52 * cos((w.x - w.y) * 2.15 + t * 0.19);
    let a2 = cos(w.y * 1.55 - sin(w.x * 1.25 + t * 0.21)) + 0.52 * sin((w.x + w.y) * 2.05 - t * 0.16);
    qx = a1 * 0.65 + vel.x * 2.5 + field.x * 1.85;
    qy = a2 * 0.65 + vel.y * 2.5 + field.y * 1.85;
    order = clamp(length(vec2f(qx, qy)) * max(0.35, param(0u)), 0.0, 1.60);
  }
  let theta = 0.5 * atan2(qy, qx);

  // Crossed-polarizer transmittance: sin²(2θ - φ) produces velvety 4-brush Schlieren crosses
  let polAngle = t * 0.10;
  let brushes = sin(2.0 * theta - polAngle);
  let extinct = pow(brushes * brushes, 1.15);

  // Fine nematic fibril texture aligned along director angle θ
  let dirN = vec2f(cos(theta), sin(theta));
  let perpN = vec2f(-dirN.y, dirN.x);
  let fibril = 0.86 + 0.26 * sin(dot(fuv - 0.5, perpN) * 95.0 + tanh(field.w) * 4.0);

  // Globally vivid Michel–Lévy multi-order birefringent spectrum across the whole plate
  let oilPhase = clamp(safe1(sampleOilPhase(fuv)), 0.0, 1.0);
  let spatialPhase = (p.x * 1.35 + p.y * 1.15) * 0.90 + dot(dye, vec3f(0.85, 1.35, 1.75)) * 1.35;
  let retard = (order * 2.05 + tanh(field.w * 0.85) * 1.95 + oilPhase * 1.05 + spatialPhase + U.mid * 0.26) * clamp(param(1u), 1.0, 3.2);
  let biref = vec3f(
    0.5 + 0.5 * cos(retard),
    0.5 + 0.5 * cos(retard - 2.094),
    0.5 + 0.5 * cos(retard - 4.188)
  );
  let harmonyMix = mix(mix(U.col0.rgb, U.col1.rgb, 0.5 + 0.5 * sin(retard * 0.58)), U.col2.rgb, 0.5 + 0.5 * cos(retard * 0.48));
  let richBiref = mix(biref * 1.22, harmonyMix * 1.18, 0.36) * fibril;

  // Highlight motile +1/2 comet defects in incandescent gold and -1/2 trefoils in electric sapphire
  let plusCore = smoothstep(0.16, 0.50, qCharge);
  let minusCore = smoothstep(0.16, 0.50, -qCharge);
  let defectCore = exp(-order * 5.2) * (0.38 + 0.20 * U.hit);
  let defectGlow = mix(U.col1.rgb, vec3f(1.0, 0.95, 0.82), 0.35) * (defectCore * 0.52 + plusCore * (0.95 + 0.24 * U.hit))
    + mix(U.col0.rgb, vec3f(0.75, 0.92, 1.0), 0.30) * (minusCore * (0.88 + 0.20 * U.hit));

  let plateCol = clamp(safe3(textureSample(plateTex, samp, uv).rgb), vec3f(0.0), vec3f(2.0));
  let fresh = richBiref * extinct * (0.24 + 0.96 * smoothstep(0.06, 0.92, order)) + defectGlow + plateCol * clamp(param(2u), 0.0, 0.22);
  let prev = max(safe3(textureSample(prevFrame, samp, screenAdvect(uv, vel, 0.005)).rgb), vec3f(0.0));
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
    description: 'Faceted Australian black-opal Bragg liquid crystal: advected Voronoi crystalline domains flash electric emerald, turquoise, royal violet, magenta, and molten gold fire across deep wet obsidian oil rivers.',
    usesFeedback: true,
    defaultParams: [1.32, 1.12, 0.22, 0.0],
    palette: ['#00e5a8', '#8a2be2', '#ffb300'],
    wgsl: /* wgsl */ `
fn opalHash2(p: vec2f) -> vec2f {
  let k = vec2f(dot(p, vec2f(127.1, 311.7)), dot(p, vec2f(269.5, 183.3)));
  return fract(sin(k) * 43758.5453);
}

// Voronoi crystalline opal facet: returns (edgeDist, cellHashA, cellHashB, facetTilt)
fn opalFacet(x: vec2f, t: f32) -> vec4f {
  let n = floor(x);
  let f = fract(x);
  var md1: f32 = 8.0;
  var md2: f32 = 8.0;
  var bestH = vec2f(0.0);
  var bestOff = vec2f(0.0);
  for (var j: i32 = -1; j <= 1; j++) {
    for (var i: i32 = -1; i <= 1; i++) {
      let g = vec2f(f32(i), f32(j));
      let h = opalHash2(n + g);
      let o = 0.5 + 0.42 * sin(t * 0.28 + 6.2831 * h);
      let r = g + o - f;
      let d = dot(r, r);
      if (d < md1) {
        md2 = md1;
        md1 = d;
        bestH = h;
        bestOff = r;
      } else if (d < md2) {
        md2 = d;
      }
    }
  }
  let edge = sqrt(md2) - sqrt(md1);
  let tilt = atan2(bestOff.y, bestOff.x);
  return vec4f(edge, bestH.x, bestH.y, tilt);
}

fn cartridge(uv: vec2f) -> vec4f {
  let fuv = fluidUv(uv);
  let fp = fluidPx() * 1.6;
  let vel = safe2(textureSample(fluidVel, samp, fuv).xy);
  let field = safe4(textureSample(fluidField, samp, fuv));
  let dye = max(safe3(textureSample(fluidDye, samp, fuv).rgb), vec3f(0.0));
  let plateCol = clamp(safe3(textureSample(plateTex, samp, uv).rgb), vec3f(0.0), vec3f(2.0));

  let oilPhase = clamp(safe1(sampleOilPhase(fuv)), 0.0, 1.0);
  let oilH = clamp(safe1(sampleSurfaceH(fuv)) * 520.0, 0.0, 1.2);
  let oR = clamp(safe1(sampleOilPhase(fuv + vec2f(fp, 0.0))), 0.0, 1.0);
  let oL = clamp(safe1(sampleOilPhase(fuv - vec2f(fp, 0.0))), 0.0, 1.0);
  let oU = clamp(safe1(sampleOilPhase(fuv + vec2f(0.0, fp))), 0.0, 1.0);
  let oD = clamp(safe1(sampleOilPhase(fuv - vec2f(0.0, fp))), 0.0, 1.0);
  let oilRim = tanh(length(vec2f(oR - oL, oU - oD)) * 6.5);

  let speed = tanh(length(vel) * 1.85);
  let slope = tanh(length(field.xy) * 1.35 + oilRim * 0.9);
  let vort = tanh(abs(field.z) * 1.35);
  let hBound = tanh(field.w * 0.65);

  // Split mode cleanly by physicsLensDetail (param 0u):
  //   lavaMode = 0.0 (black-opal, detail ~0.96): dark pitch-black obsidian host stone + sharp isolated pinfire crystal shards
  //   lavaMode = 1.0 (opal-lava,  detail ~0.30): Round 3 obsidian + rolling oil-cell Voronoi Bragg mosaic & pinfire with richer pure jewel fire
  let lavaMode = smoothstep(1.68, 1.18, param(0u));
  let velCalm = tanh(vel * 0.6);
  let warp = velCalm * mix(0.06, 0.85, lavaMode) + tanh(field.xy * 0.7) * mix(0.03, 0.16, lavaMode)
    + vec2f(sin(hBound * 1.8 + U.time * 0.16), cos(hBound * 1.6 - U.time * 0.14)) * mix(0.03, 0.04, lavaMode);

  let crystalScale = mix(8.2, 13.5, lavaMode);
  let facA = opalFacet((fuv - 0.5) * crystalScale - warp * mix(0.75, 2.0, lavaMode), U.time * mix(0.75, 1.0, lavaMode));
  let facB = opalFacet((fuv - 0.5) * (crystalScale * mix(1.50, 2.05, lavaMode)) + warp * mix(0.55, 1.45, lavaMode) + vec2f(3.7, -2.1), U.time * mix(0.82, 1.12, lavaMode));

  let grainGapA = smoothstep(mix(0.07, 0.04, lavaMode), mix(0.24, 0.15, lavaMode), facA.x);
  let grainGapB = smoothstep(mix(0.08, 0.05, lavaMode), mix(0.26, 0.18, lavaMode), facB.x);
  // Smooth continuous tilt phase (no atan2 branch-cut jumps across velocity zero-crossings)
  let viewAng = tanh(field.x * 0.6 + velCalm.x * 0.25) * 1.0 + tanh(field.y * 0.6 + velCalm.y * 0.25) * 1.0;
  let facetFlashA = pow(max(0.0, cos(facA.y * 6.2831 - viewAng - U.time * 0.22 + hBound * mix(0.9, 1.6, lavaMode))), mix(2.0, 2.1, lavaMode));
  let facetFlashB = pow(max(0.0, cos(facB.y * 6.2831 + viewAng * 0.7 + U.time * 0.24 - oilPhase * mix(1.6, 2.2, lavaMode))), mix(2.2, 2.6, lavaMode));

  // Rich pure-harmony spectral fire (narrower pure Bragg peaks for richer, deeper jewel saturation)
  let dyeShift = dot(dye, vec3f(0.45, 0.85, 1.25));
  let pitchA = (facA.y * 6.2831 + facA.z * 2.1 + hBound * 2.0 + oilPhase * 2.0 + dyeShift * 1.0) * clamp(param(1u), 0.6, 1.5) + U.time * 0.16;
  let pitchB = (facB.y * 6.2831 + speed * 2.4 + slope * 1.7) * 1.15 - U.time * 0.18;

  let w0 = pow(0.5 + 0.5 * cos(pitchA), 3.6);
  let w1 = pow(0.5 + 0.5 * cos(pitchA + 2.094), 3.6);
  let w2 = pow(0.5 + 0.5 * cos(pitchA + 4.188), 3.6);
  let jewelA = U.col0.rgb * w0 * 2.05 + U.col1.rgb * w1 * 2.05 + U.col2.rgb * w2 * 2.05;
  let jewelB = U.col1.rgb * pow(0.5 + 0.5 * cos(pitchB), 3.0) * 1.90
    + U.col2.rgb * pow(0.5 + 0.5 * cos(pitchB - 2.094), 3.0) * 1.95
    + U.col0.rgb * pow(0.5 + 0.5 * cos(pitchB - 4.188), 3.0) * 1.80;
  let prismB = vec3f(
    pow(0.5 + 0.5 * cos(pitchB), 3.4),
    pow(0.5 + 0.5 * cos(pitchB - 2.094), 3.4),
    pow(0.5 + 0.5 * cos(pitchB - 4.188), 3.4)
  ) * 1.90;
  let facetColor = mix(jewelA, mix(jewelB, prismB, lavaMode), 0.35 + 0.25 * facA.z);

  // Mode 0 (Black Opal): pitch-black polished obsidian with luminous isolated gemstone shards & smooth anti-aliased pinfire
  let shardGate = smoothstep(0.32, 0.76, facA.z * 0.65 + facetFlashA * 0.70 + vort * 0.52 + slope * 0.50);
  let blackOpalCol = vec3f(0.003, 0.004, 0.010)
    + facetColor * grainGapA * shardGate * (0.42 + 1.45 * facetFlashA)
    + jewelB * grainGapB * pow(facetFlashB, 1.4) * (0.40 + 0.75 * vort + 0.55 * speed) * 0.78
    + mix(U.col1.rgb, vec3f(0.85, 0.98, 1.0), 0.30) * pow(clamp(slope * 0.80 + vort * 0.60, 0.0, 1.0), 3.8) * 0.42;

  // Mode 1 (Opal Lava): Round 3 deep glossy obsidian host rock with richer jewel mosaic fire, oil-cell pinfire & wet specular
  let energyMask = smoothstep(0.08, 0.62, oilPhase * 0.95 + oilRim * 0.92 + slope * 0.85 + vort * 0.85 + speed * 0.72 + tanh(length(dye) * 1.5) * 0.48);
  let mosaicFire = facetColor * grainGapA * (0.32 + 1.48 * facetFlashA) * (0.24 + 1.04 * energyMask);
  let pinFire = mix(prismB, jewelA, 0.38) * grainGapB * facetFlashB * (0.36 + 0.98 * oilRim + 0.65 * vort + 0.45 * oilH);
  let wetSpec = mix(U.col0.rgb, vec3f(1.0, 0.96, 0.90), 0.38) * pow(clamp(oilRim * 0.85 + slope * 0.75, 0.0, 1.0), 3.2) * (0.62 + 0.24 * U.hit);
  let opalLavaCol = vec3f(0.004, 0.005, 0.013) + dye * 0.12 + mosaicFire + pinFire * 0.88 + wetSpec;

  let fresh = mix(blackOpalCol, opalLavaCol, lavaMode)
    + min(plateCol, vec3f(0.85)) * clamp(param(2u), 0.0, 0.22) * (0.15 + 0.85 * lavaMode);

  let prev = max(safe3(textureSample(prevFrame, samp, screenAdvect(uv, vel, 0.003)).rgb), vec3f(0.0));
  let rawCol = mix(prev * mix(0.90, 0.84, lavaMode), fresh, mix(0.18, 0.36, lavaMode));
  let peak = max(rawCol.r, max(rawCol.g, rawCol.b));
  let outCol = rawCol * (1.0 / (1.0 + peak * 0.26));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  // ── Part 2: Frontier / Unsolved Liquid Physics (PLAN 34a-12) ──────────
  {
    id: 'pilot-wave',
    name: 'Pilot-Wave Quantum Walkers',
    description: 'Solver-coupled Couder–Bush hydrodynamic quantum corrals: live FaradayPlate standing waves (η) bend across oil–water boundaries into crisp concentric wave rings, optical caustics, and luminous walker droplets.',
    usesFeedback: true,
    defaultParams: [1.35, 0.84, 0.18, 0.0],
    palette: ['#00e5ff', '#ffb300', '#ff2a85'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let fuv = fluidUv(uv);
  let fp = fluidPx() * 1.7;
  let vel = safe2(textureSample(fluidVel, samp, fuv).xy);
  let field = safe4(textureSample(fluidField, samp, fuv));
  let dye = max(safe3(textureSample(fluidDye, samp, fuv).rgb), vec3f(0.0));
  let plateCol = clamp(safe3(textureSample(plateTex, samp, uv).rgb), vec3f(0.0), vec3f(2.0));

  let drive = clamp(param(0u), 0.45, 2.2);
  let memDecay = clamp(param(1u), 0.55, 0.90);

  // Live FaradayPlate standing-wave height η(x,y) + high-resolution gradient & Laplacian caustics
  let eC = safe1(sampleFaradayEta(fuv));
  let eR = safe1(sampleFaradayEta(fuv + vec2f(fp, 0.0)));
  let eL = safe1(sampleFaradayEta(fuv - vec2f(fp, 0.0)));
  let eU = safe1(sampleFaradayEta(fuv + vec2f(0.0, fp)));
  let eD = safe1(sampleFaradayEta(fuv - vec2f(0.0, fp)));
  let etaGrad = vec2f(eR - eL, eU - eD) * 0.5;
  let etaLap = (eR + eL + eU + eD) - 4.0 * eC;

  // Live oil-water emulsion boundary acts as the deformable quantum corral wall
  let oilPhase = clamp(safe1(sampleOilPhase(fuv)), 0.0, 1.0);
  let oilH = clamp(safe1(sampleSurfaceH(fuv)) * 540.0, 0.0, 1.2);
  let oilR = clamp(safe1(sampleOilPhase(fuv + vec2f(fp, 0.0))), 0.0, 1.0);
  let oilL = clamp(safe1(sampleOilPhase(fuv - vec2f(fp, 0.0))), 0.0, 1.0);
  let oilU = clamp(safe1(sampleOilPhase(fuv + vec2f(0.0, fp))), 0.0, 1.0);
  let oilD = clamp(safe1(sampleOilPhase(fuv - vec2f(0.0, fp))), 0.0, 1.0);
  let wallGrad = vec2f(oilR - oilL, oilU - oilD) * 0.65 + field.xy * 0.90;
  let corralWall = smoothstep(0.02, 0.28, length(wallGrad) + abs(field.z) * 1.85);

  // Smooth positive Faraday wave envelope + sharp concentric interference fringes
  let etaEnv = tanh(abs(eC) * 26.0);
  let etaSlope = tanh(length(etaGrad) * 42.0);
  let etaCurv = tanh(abs(etaLap) * 52.0);
  let wavePhase = (eC * 42.0 + tanh(field.w * 0.7) * 4.5 + length(fuv - 0.5) * 26.0) - U.time * 2.4;
  let rings = pow(0.5 + 0.5 * cos(wavePhase), 3.0) * (0.28 + 0.85 * etaEnv + 0.45 * tanh(length(vel) * 1.8));
  let caust = pow(clamp((etaCurv * 1.25 + etaSlope * 1.15 + rings * 0.95 + tanh(abs(field.z) * 1.4) * 0.75) * drive * 0.68, 0.0, 1.5), 1.35);

  // Glossy specular dark-field studio lens lighting on the Faraday bath surface
  let surfN = normalize(vec3f(-etaGrad * 46.0 - wallGrad * 2.4, 0.55));
  let keySpec = pow(max(0.0, dot(surfN, normalize(vec3f(0.45, 0.58, 0.68)))), 28.0);
  let rimSpec = pow(max(0.0, dot(surfN, normalize(vec3f(-0.62, -0.45, 0.64)))), 12.0);

  // Sharp refractive bouncing walker droplets & luminous interference ripples
  let peakRaw = etaCurv * smoothstep(0.03, 0.36, etaEnv * drive + tanh(length(vel)) * 0.75 + oilPhase * 0.55);
  let walkerCore = smoothstep(0.32, 0.88, peakRaw + pow(clamp(oilH * (1.0 - corralWall * 0.45), 0.0, 1.0), 1.45) * 0.82);
  let walkerHalo = smoothstep(0.10, 0.50, peakRaw + corralWall * 0.48) * (1.0 - walkerCore * 0.55);

  let prev = max(safe3(textureSample(prevFrame, samp, screenAdvect(uv, vel, 0.007)).rgb), vec3f(0.0));

  // Deep midnight-indigo optical well with vibrant jewel quantum standing waves (zero cream/white blowout)
  let deep = vec3f(0.005, 0.007, 0.024) + U.col1.rgb * (0.06 + 0.14 * oilPhase) + dye * 0.14;
  let waveTint = mix(U.col0.rgb, U.col1.rgb, clamp(0.20 + 0.80 * rings, 0.0, 1.0));
  let corralTint = mix(U.col2.rgb, U.col0.rgb, 0.5 + 0.5 * sin(wavePhase * 0.5 + U.time * 0.35));
  let corralCaustic = corralTint * corralWall * (0.68 + 1.15 * caust + 0.24 * U.hit);
  let walkerHue = mix(U.col2.rgb, U.col0.rgb, 0.45);
  let walkers = mix(walkerHue, vec3f(0.95, 0.97, 1.0), 0.24) * walkerCore * (1.35 + 0.22 * U.hit)
    + U.col0.rgb * walkerHalo * 1.18
    + U.col0.rgb * keySpec * 0.85
    + U.col2.rgb * rimSpec * 0.82;
  let fresh = deep + waveTint * (caust * 1.12 + rings * 0.78 + etaEnv * 0.46) + corralCaustic + walkers;
  let smoothed = mix(prev * (0.76 + 0.12 * memDecay), fresh, 0.46);
  let rawCol = smoothed + min(plateCol, vec3f(0.68)) * clamp(param(2u), 0.0, 0.16) * (0.28 + 0.72 * corralWall);
  let peak = max(rawCol.r, max(rawCol.g, rawCol.b));
  let outCol = rawCol * (1.0 / (1.0 + peak * 0.34));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'odd-viscosity',
    name: 'Odd-Viscosity Edge Waves',
    description: 'Chiral active fluid with skew-symmetric odd viscosity (ν_o ∇²u⊥): strictly unidirectional multi-spectral jewel topological waves glide one-way around every fluid boundary.',
    usesFeedback: true,
    defaultParams: [1.35, 0.84, 0.18, 0.0],
    palette: ['#00f5d4', '#ff2a85', '#ffb300'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let fuv = fluidUv(uv);
  let fp = fluidPx() * 2.1;
  let vC = safe2(textureSample(fluidVel, samp, fuv).xy);
  let vR = safe2(textureSample(fluidVel, samp, clamp(fuv + vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))).xy);
  let vL = safe2(textureSample(fluidVel, samp, clamp(fuv - vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))).xy);
  let vU = safe2(textureSample(fluidVel, samp, clamp(fuv + vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))).xy);
  let vD = safe2(textureSample(fluidVel, samp, clamp(fuv - vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))).xy);

  let fC = safe4(textureSample(fluidField, samp, fuv));
  let fR = safe4(textureSample(fluidField, samp, clamp(fuv + vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))));
  let fL = safe4(textureSample(fluidField, samp, clamp(fuv - vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))));
  let fU = safe4(textureSample(fluidField, samp, clamp(fuv + vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))));
  let fD = safe4(textureSample(fluidField, samp, clamp(fuv - vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))));

  let dR = length(max(safe3(textureSample(fluidDye, samp, clamp(fuv + vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))).rgb), vec3f(0.0)));
  let dL = length(max(safe3(textureSample(fluidDye, samp, clamp(fuv - vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))).rgb), vec3f(0.0)));
  let dU = length(max(safe3(textureSample(fluidDye, samp, clamp(fuv + vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))).rgb), vec3f(0.0)));
  let dD = length(max(safe3(textureSample(fluidDye, samp, clamp(fuv - vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))).rgb), vec3f(0.0)));
  let dyeC = max(safe3(textureSample(fluidDye, samp, fuv).rgb), vec3f(0.0));
  let plateCol = clamp(safe3(textureSample(plateTex, samp, uv).rgb), vec3f(0.0), vec3f(2.0));

  // Skew-symmetric odd-viscosity force ν_o ∇²u⊥ (rotates viscous stress 90° -> unidirectional boundary wave)
  let lapV = (vR + vL + vU + vD) - 4.0 * vC;
  let oddForce = vec2f(-lapV.y, lapV.x) * (22.0 * max(0.35, param(0u)));

  let gradN = vec2f(dR - dL, dU - dD) * 2.8
    + vec2f(fR.w - fL.w, fU.w - fD.w) * 5.2
    + fC.xy * 2.05
    + vec2f(vR.x - vL.x, vU.y - vD.y) * 2.2;
  let gradNorm = tanh(length(gradN) * 0.68);
  let speed = tanh(length(vC) * 1.75);
  let vort = tanh(abs(fC.z) * 1.25);
  let edgeBand = smoothstep(0.14, 0.66, gradNorm + vort * 0.62 + tanh(length(oddForce) * 0.30) * 0.42);
  let rimCore = pow(smoothstep(0.32, 0.82, gradNorm * 1.15 + vort * 0.75), 1.55);
  let tangent = normalize(vec2f(-gradN.y, gradN.x) + vec2f(1e-4, 0.0));

  // Strictly one-way chiral transport along every boundary tangent
  let chiralVel = tangent * (0.55 * edgeBand * clamp(param(0u), 0.4, 1.6)) + vC;
  let prevChiral = max(safe3(textureSample(prevFrame, samp, screenAdvect(uv, chiralVel, 0.009)).rgb), vec3f(0.0));

  // Multi-spectral chiral wave packets gliding around boundaries
  let ang = atan2(gradN.y, gradN.x);
  let arcCoord = ang * 4.5 + length(dyeC) * 5.2 + tanh(fC.w * 0.8) * 6.5 - U.time * 4.0;
  let chiralCrest = pow(0.5 + 0.5 * sin(arcCoord + speed * 3.4), 2.1);
  let secondaryWave = pow(0.5 + 0.5 * sin(arcCoord * 2.0 - U.time * 2.0), 2.8);
  let innerSwirl = smoothstep(0.06, 0.72, speed * 1.25 + length(dyeC) * 0.48);

  let huePhase = ang * 1.4 + dot(dyeC, vec3f(0.9, 1.4, 2.0)) * 2.2 - U.time * 0.45;
  let edgeHueA = mix(U.col0.rgb, U.col1.rgb, 0.5 + 0.5 * sin(huePhase));
  let edgeHueB = mix(U.col1.rgb, U.col2.rgb, 0.5 + 0.5 * cos(huePhase * 1.3 + speed * 2.0));

  let obsidian = vec3f(0.005, 0.008, 0.022) + U.col0.rgb * (0.04 + 0.10 * innerSwirl) + dyeC * 0.24;
  let primaryEdge = mix(edgeHueA, edgeHueB, 0.45 * secondaryWave) * (edgeBand * (0.48 + 1.05 * chiralCrest));
  let goldRim = mix(U.col2.rgb, edgeHueB, 0.35) * (rimCore * (chiralCrest * 1.30 + secondaryWave * 0.82) * (0.98 + 0.28 * U.hit));
  let specEdge = vec3f(0.98, 0.99, 0.97) * pow(rimCore * chiralCrest, 2.2) * 0.68;

  let decay = clamp(param(1u), 0.50, 0.84);
  let fresh = obsidian + primaryEdge + goldRim + specEdge;
  let rawCol = mix(prevChiral * decay, fresh, 0.50) + min(plateCol, vec3f(0.9)) * clamp(param(2u), 0.0, 0.22);
  let peak = max(rawCol.r, max(rawCol.g, rawCol.b));
  let outCol = rawCol * (1.0 / (1.0 + peak * 0.36));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  {
    id: 'contact-pearls',
    name: 'Contact-Line Pinning & Pearling',
    description: 'Solver-coupled De Gennes wetting hysteresis & Plateau–Rayleigh pearling: live SurfaceHeight oil domes refract dichroic jewel colors with razor-sharp chromatic prism dispersion.',
    usesFeedback: true,
    defaultParams: [1.26, 0.82, 0.26, 0.0],
    palette: ['#00e5ff', '#ff2a85', '#ffb300'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let fuv = fluidUv(uv);
  let fp = fluidPx() * 1.8;
  let vel = safe2(textureSample(fluidVel, samp, fuv).xy);
  let field = safe4(textureSample(fluidField, samp, fuv));
  let dye = max(safe3(textureSample(fluidDye, samp, fuv).rgb), vec3f(0.0));
  let plateCol = clamp(safe3(textureSample(plateTex, samp, uv).rgb), vec3f(0.0), vec3f(2.0));
  let hyster = clamp(param(0u), 0.40, 2.2);

  let hC = max(safe1(sampleSurfaceH(fuv)) * 540.0, tanh(field.w * 0.85) * 0.90);
  let hR = max(safe1(sampleSurfaceH(fuv + vec2f(fp, 0.0))) * 540.0, tanh(safe4(textureSample(fluidField, samp, clamp(fuv + vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998)))).w * 0.85) * 0.90);
  let hL = max(safe1(sampleSurfaceH(fuv - vec2f(fp, 0.0))) * 540.0, tanh(safe4(textureSample(fluidField, samp, clamp(fuv - vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998)))).w * 0.85) * 0.90);
  let hU = max(safe1(sampleSurfaceH(fuv + vec2f(0.0, fp))) * 540.0, tanh(safe4(textureSample(fluidField, samp, clamp(fuv + vec2f(0.0, fp), vec2f(0.002), vec2f(0.998)))).w * 0.85) * 0.90);
  let hD = max(safe1(sampleSurfaceH(fuv - vec2f(0.0, fp))) * 540.0, tanh(safe4(textureSample(fluidField, samp, clamp(fuv - vec2f(0.0, fp), vec2f(0.002), vec2f(0.998)))).w * 0.85) * 0.90);

  let oilPhase = clamp(safe1(sampleOilPhase(fuv)), 0.0, 1.0);
  let gradH = vec2f(hR - hL, hU - hD) * 0.5;
  let lapH = (hR + hL + hU + hD) - 4.0 * hC;

  let contactDot = dot(vel, -gradH);
  let recedingPin = smoothstep(0.0, 0.14, -contactDot * 4.5 + max(0.0, lapH) * 2.8);
  let inside = smoothstep(0.05, 0.28, max(hC, oilPhase * 0.96));
  let slopeVec = gradH * (9.5 * hyster) + field.xy * (1.75 * hyster);
  let slopeLen = min(0.96, length(slopeVec));
  let domeZ = sqrt(max(0.05, 1.0 - slopeLen * slopeLen));
  let domeNrm = normalize(vec3f(-slopeVec, domeZ));

  let prevA = clamp(safe1(textureSample(prevFrame, samp, screenAdvect(uv, vel, 0.006)).a), 0.0, 1.0);
  let wetTrail = clamp(max(inside, prevA * clamp(param(1u), 0.55, 0.88) * 0.90), 0.0, 1.0);

  // Vivid Cauchy prism RGB refraction through each live capillary glass pearl (aligned 1:1 with plateTex)
  let disp = domeNrm.xy * (0.048 * inside * hyster);
  let refrR = clamp(safe1(textureSample(plateTex, samp, clamp(uv - disp * 1.35, vec2f(0.001), vec2f(0.999))).r), 0.0, 2.0);
  let refrG = clamp(safe1(textureSample(plateTex, samp, clamp(uv - disp * 1.00, vec2f(0.001), vec2f(0.999))).g), 0.0, 2.0);
  let refrB = clamp(safe1(textureSample(plateTex, samp, clamp(uv - disp * 0.65, vec2f(0.001), vec2f(0.999))).b), 0.0, 2.0);
  let refracted = vec3f(refrR, refrG, refrB);

  let keyDir = normalize(vec3f(-0.46, 0.58, 0.67));
  let rimDir = normalize(vec3f(0.56, -0.56, 0.61));
  let specKey = pow(max(0.0, dot(domeNrm, keyDir)), 48.0) * inside;
  let specSub = pow(max(0.0, dot(domeNrm, keyDir)), 8.0) * inside;
  let caustic = pow(max(0.0, dot(domeNrm, rimDir)), 3.2) * smoothstep(0.08, 0.76, slopeLen) * inside;
  let fresnel = pow(max(0.0, 1.0 - max(0.0, domeNrm.z)), 2.1) * inside;
  let meniscusRim = smoothstep(0.10, 0.62, abs(field.z) * 2.0 + slopeLen * 1.05) * inside;

  // Dichroic jewel iridescence across pearl curvature
  let iridPhase = slopeLen * 5.8 + oilPhase * 2.6 + U.time * 0.18;
  let iridCol = mix(mix(U.col0.rgb, U.col1.rgb, 0.5 + 0.5 * sin(iridPhase)), U.col2.rgb, 0.5 + 0.5 * cos(iridPhase * 0.85 + recedingPin * 2.4));
  let glassSheet = vec3f(0.008, 0.012, 0.028) + plateCol * (0.28 + 0.14 * wetTrail) + dye * (0.14 + 0.16 * wetTrail);
  let pearlFill = refracted * (0.72 + 0.44 * domeZ) + dye * (0.36 * domeZ)
    + iridCol * (0.24 + specSub * 0.62 + caustic * 1.38 + fresnel * 1.05);
  let glint = mix(U.col0.rgb, vec3f(1.0, 0.99, 0.97), 0.68) * (specKey * 1.95 + meniscusRim * (0.38 + 0.24 * recedingPin));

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
    description: 'Solver-coupled acoustic cavitation: live Faraday standing waves and vortex low-pressure cores weave branching Bjerknes microbubble trees that collapse in UV-cyan, magenta & gold shockwaves.',
    usesFeedback: true,
    defaultParams: [1.35, 0.84, 0.16, 0.0],
    palette: ['#00e5ff', '#ff2a85', '#5b3dff'],
    wgsl: /* wgsl */ `
fn cartridge(uv: vec2f) -> vec4f {
  let fuv = fluidUv(uv);
  let fp = fluidPx() * 1.85;
  let vC = safe2(textureSample(fluidVel, samp, fuv).xy);
  let vR = safe2(textureSample(fluidVel, samp, clamp(fuv + vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))).xy);
  let vL = safe2(textureSample(fluidVel, samp, clamp(fuv - vec2f(fp, 0.0), vec2f(0.002), vec2f(0.998))).xy);
  let vU = safe2(textureSample(fluidVel, samp, clamp(fuv + vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))).xy);
  let vD = safe2(textureSample(fluidVel, samp, clamp(fuv - vec2f(0.0, fp), vec2f(0.002), vec2f(0.998))).xy);
  let field = safe4(textureSample(fluidField, samp, fuv));
  let dye = max(safe3(textureSample(fluidDye, samp, fuv).rgb), vec3f(0.0));
  let plateCol = clamp(safe3(textureSample(plateTex, samp, uv).rgb), vec3f(0.0), vec3f(2.0));

  let eC = safe1(sampleFaradayEta(fuv));
  let eR = safe1(sampleFaradayEta(fuv + vec2f(fp, 0.0)));
  let eL = safe1(sampleFaradayEta(fuv - vec2f(fp, 0.0)));
  let eU = safe1(sampleFaradayEta(fuv + vec2f(0.0, fp)));
  let eD = safe1(sampleFaradayEta(fuv - vec2f(0.0, fp)));
  let etaGrad = vec2f(eR - eL, eU - eD) * 0.5;
  let etaLap = (eR + eL + eU + eD) - 4.0 * eC;

  // Aspect-correct radial acoustic resonator coordinate
  let p = (fuv - 0.5) * 3.0;
  let rad = length(p);
  let fftLow = safe1(textureSample(audioTex, samp, vec2f(clamp(rad * 0.35, 0.02, 0.35), 0.25)).r);
  let gain = clamp(param(0u), 0.40, 2.0);

  let vort = (vR.y - vL.y) - (vU.x - vD.x);
  let conv = -((vR.x - vL.x) + (vU.y - vD.y));
  let etaEnv = tanh(abs(eC) * 22.0);
  let etaGradEnv = tanh(length(etaGrad) * 30.0);
  let etaLapEnv = tanh(abs(etaLap) * 40.0);
  let shearStr = abs(vort) * 4.4 + max(0.0, conv) * 4.6 + etaGradEnv * 1.20;

  // Branching Bjerknes acoustic cavitation filaments + concentric resonator shock rings
  let ridgeA = smoothstep(0.08, 0.68, shearStr * gain);
  let ridgeB = pow(clamp(etaLapEnv * 1.18 + tanh(abs(field.z) * 1.8) * 0.85, 0.0, 1.35), 1.65);
  let acousticWave = pow(0.5 + 0.5 * cos(rad * 18.0 - U.time * 4.5 + eC * 16.0), 4.0) * exp(-rad * 0.85);
  let tree = (ridgeA * 0.88 + ridgeB * 0.82) * (0.48 + 0.46 * U.bass + tanh(length(vC) * 1.4) * 0.92);
  let standing = pow(clamp(etaEnv * 1.05 + tanh(abs(field.w) * 0.45) * 0.42, 0.0, 1.15), 1.85) * (0.30 + 0.38 * U.mid);

  // Central acoustic pressure node star + vortex cavitation pinpoints
  let collapseDrive = clamp((0.54 + U.bass * 0.46 + U.hit * 0.48 + fftLow * 0.16) * gain, 0.36, 1.55);
  let centerNode = exp(-rad * rad * 18.0) * (0.72 + 0.55 * U.bass + 0.45 * U.hit);
  let corePot = clamp((abs(vort) * 3.2 + etaEnv * 1.22 + max(0.0, conv) * 2.6) * gain + centerNode * 1.25, 0.0, 1.95);
  let starCore = pow(smoothstep(0.50, 1.30, corePot), 2.3) * 2.2 * collapseDrive;
  let starHalo = pow(smoothstep(0.20, 1.02, corePot), 1.45) * 0.92 * collapseDrive;
  let shockRing = (pow(clamp(etaLapEnv * smoothstep(0.06, 0.48, etaEnv + length(vC)), 0.0, 1.25), 1.6) + acousticWave * 0.72) * collapseDrive;

  let prev = max(safe3(textureSample(prevFrame, samp, screenAdvect(uv, vC, 0.007)).rgb), vec3f(0.0));
  let decay = clamp(param(1u), 0.55, 0.86);

  // Deep abyssal Cherenkov plasma: indigo void, UV-cyan filaments, magenta shockwaves & incandescent star core
  let abyss = vec3f(0.005, 0.007, 0.026) + U.col2.rgb * (0.08 + 0.26 * standing) + dye * 0.14;
  let cyanPlasma = U.col0.rgb;
  let magentaShock = U.col1.rgb;
  let filaments = cyanPlasma * (tree * 1.28 + shockRing * 0.65)
    + magentaShock * (ridgeB * 0.98 + shockRing * 1.05)
    + U.col2.rgb * (ridgeA * 0.52 + acousticWave * 0.55);
  let starLight = mix(cyanPlasma, magentaShock, 0.40) * starHalo * 1.05 + mix(cyanPlasma, vec3f(1.0, 0.98, 0.94), 0.55) * starCore * 0.88;

  let fresh = abyss + filaments + starLight;
  let rawCol = mix(prev * (0.76 + 0.14 * decay), fresh, 0.38) + min(plateCol, vec3f(0.85)) * clamp(param(2u), 0.0, 0.18);
  let peak = max(rawCol.r, max(rawCol.g, rawCol.b));
  let outCol = rawCol * (1.0 / (1.0 + peak * 0.36));
  return vec4f(mix(plateCol, outCol, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
  },
  FRACTAL_TUNNEL_CARTRIDGE,
];

export function findBuiltInPhysicsCartridge(id: string): BuiltInPhysicsCartridge | undefined {
  return BUILTIN_PHYSICS_CARTRIDGES.find((c) => c.id === id);
}
