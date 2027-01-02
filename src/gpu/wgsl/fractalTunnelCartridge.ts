/**
 * Fluid-Fed 3D Menger-KIFS Fractal Tunnel — WebGPU Raymarched Cartridge.
 *
 * Marches rays down an infinite 3-fold triangular-prism mirror cathedral carved
 * by a recursive 5-level Menger Sponge + KIFS architectural fractal, terminating
 * in a razor-sharp morphing sacred-geometry mandala portal at the vanishing point.
 * Cohesive jewel palettes, deep obsidian shadows, stepped metallic bevels, and
 * glowing filigree inlays are tinted live by ChromaGlass fluid dyes and music.
 */
import type { BuiltInPhysicsCartridge } from './physicsCartridges';

export const FRACTAL_TUNNEL_CARTRIDGE: BuiltInPhysicsCartridge = {
  id: 'fractal-tunnel',
  name: 'Kaleidoscopic Fractal Tunnel',
  description: 'Real-time 3D raymarched triangular-prism Menger/KIFS fractal cathedral corridor and morphing sacred-geometry mandala portal painted live by ChromaGlass fluid dyes and music.',
  usesFeedback: true,
  /*
    Slot 0 is the detail, which a look that uses the tunnel as a lens scales with its Lens Detail dial.
    Slots 1 to 8 are the cartridge's own dials at rest: mirrors, roll, twist, morph, fog, glow, portal
    and liquid (lib/cartridgeTunnel.ts names them and gives each its ends). `detailOnly` keeps the lens
    path from scaling slot 1 with the detail as it does for the ten liquid lenses, whose slot 1 is a
    second strength: here it is the number of mirrors, and 3 has to stay 3.
  */
  defaultParams: [0.80, 3, 1, 1, 1, 1, 1, 1, 0.5],
  detailOnly: true,
  palette: ['#ff9d1c', '#e0119d', '#00e5d4'],
  wgsl: /* wgsl */ `
const FT_PI: f32 = 3.14159265;
const FT_TAU: f32 = 6.28318530;

fn ftRot(a: f32) -> mat2x2f {
  let c = cos(a);
  let s = sin(a);
  return mat2x2f(c, -s, s, c);
}

// Cohesive, high-chroma psychedelic jewel spectrum (molten gold, crimson, magenta, violet, cyan, emerald)
fn ftSpectrum(t: f32) -> vec3f {
  let a = vec3f(0.50, 0.43, 0.50);
  let b = vec3f(0.50, 0.47, 0.48);
  let c = vec3f(1.0, 1.0, 1.0);
  let d = vec3f(0.00, 0.28, 0.60);
  let s = max(a + b * cos(FT_TAU * (c * t + d)), vec3f(0.0));
  return pow(s, vec3f(1.28));
}

// Exact 360-degree N-fold polar kaleidoscope mirror fold (folds=3.0 -> equilateral triangular cathedral)
fn ftFoldPolar(p: vec2f, folds: f32) -> vec2f {
  let r = length(p);
  let sector = FT_TAU / folds;
  let a0 = atan2(p.y, p.x);
  let a = abs(a0 - floor(a0 / sector + 0.5) * sector);
  return vec2f(cos(a), sin(a)) * r;
}

// Infinite cross SDF for recursive Menger Sponge architectural carving
fn ftCross(p: vec3f) -> f32 {
  let a = abs(p);
  let d1 = max(a.x, a.y);
  let d2 = max(a.y, a.z);
  let d3 = max(a.z, a.x);
  return min(d1, min(d2, d3));
}

// 3-fold Triangular Mirror Cathedral with recursive 5-level Menger + KIFS architectural carving
// Returns vec4f(signedDist, recursionLevelTrap, filigreeLineTrap, bevelTrap)
fn ftMap(posIn: vec3f, morphA: f32, morphB: f32, detail: f32, shape: vec2f) -> vec4f {
  let twist = posIn.z * 0.036 * shape.y * sin(morphB * 0.85);
  let pxy = ftRot(twist) * posIn.xy;

  // N-fold kaleidoscope (360-degree seamless mirror symmetry); three mirrors make the equilateral triangular hall
  let k = ftFoldPolar(pxy, shape.x);

  // Open central triangular flight throat revealing the glowing fractal mandala portal
  let zPulse = 0.055 * sin(posIn.z * 1.4);
  let throatVoid = (0.41 + zPulse) - k.x;

  // Infinite periodic cathedral bays along Z
  let bay = 2.0;
  let zRep = (fract(posIn.z / bay + 0.5) - 0.5) * bay;
  // Base architectural shell: solid cathedral walls surrounding the inner corridor, deeply carved by Menger passes
  let wallBase = 0.50 - k.x;
  var d = wallBase;

  var q = vec3f(k.x - 0.90, k.y, zRep);
  let rot1 = ftRot(morphA * 0.20);
  let rot2 = ftRot(morphB * 0.16);

  var scale = 1.0;
  var trapLvl = 0.0;
  var trapLine = 1e4;
  var trapBevel = 0.0;
  let carveScale = mix(2.80, 3.05, clamp(detail, 0.0, 1.0));

  for (var i = 0; i < 5; i++) {
    let fi = f32(i);
    let a = abs(fract(q * scale * 0.5 + 0.5) * 2.0 - 1.0);
    var r = abs(1.0 - 3.0 * a);

    if (i >= 1) {
      let rXY = rot1 * r.xy;
      r = vec3f(rXY.x, rXY.y, r.z);
    }
    if (i == 2 || i == 4) {
      let rYZ = rot2 * r.yz;
      r = vec3f(r.x, rYZ.x, rYZ.y);
    }

    let cD = (1.0 - ftCross(r)) / (scale * 3.0);
    if (cD > d) {
      d = cD;
      trapLvl = fi * 0.18 + 0.05 * r.z;
    }

    let edgeD = min(abs(a.x - 0.333), min(abs(a.y - 0.333), abs(a.z - 0.333))) / scale;
    trapLine = min(trapLine, edgeD);
    trapBevel += exp(-6.0 * abs(r.x - r.y)) * (0.20 / (1.0 + fi * 0.45));

    scale *= carveScale;
  }

  // Outer backing shell ensures 100% enclosed cathedral depth behind even the deepest carved arches
  let backShell = 2.05 - k.x;
  d = min(d, backShell);

  // Clean central triangular corridor opening straight into the vanishing-point mandala
  d = max(d, throatVoid);
  return vec4f(d, trapLvl, trapLine, trapBevel);
}

fn ftNormal(p: vec3f, eps: f32, morphA: f32, morphB: f32, detail: f32, shape: vec2f) -> vec3f {
  let e = vec2f(eps, -eps);
  return normalize(
    e.xyy * ftMap(p + e.xyy, morphA, morphB, detail, shape).x +
    e.yyx * ftMap(p + e.yyx, morphA, morphB, detail, shape).x +
    e.yxy * ftMap(p + e.yxy, morphA, morphB, detail, shape).x +
    e.xxx * ftMap(p + e.xxx, morphA, morphB, detail, shape).x
  );
}

// Large, crisp, glowing 3-fold / 6-fold sacred-geometry Kali-set mandala centerpiece at the tunnel apex
fn ftMandalaPortal(pIn: vec2f, t: f32, morph: f32, colorShift: f32, fluidDyeCol: vec3f, energy: f32, bass: f32, folds: f32) -> vec3f {
  let r = length(pIn);
  let p3 = ftFoldPolar(ftRot(t * 0.14) * pIn, folds);
  let p6 = ftFoldPolar(ftRot(-t * 0.20) * pIn, folds * 2.0);

  // Crisp glowing nested equilateral triangle & hexagram frames at the tunnel throat
  let pulse = 0.022 * sin(t * 1.4) + 0.015 * bass;
  let triOuter = exp(-abs(p3.x - (0.26 + pulse)) * 75.0);
  let triMid   = exp(-abs(p6.x - (0.17 + pulse * 0.7)) * 88.0);
  let triInner = exp(-abs(p3.x - (0.095 + pulse * 0.4)) * 105.0);
  let mirrorSpokes = exp(-abs(p3.y) * 72.0) * smoothstep(0.55, 0.05, r);

  // Intricate recursive Kali-set crystalline flower filling the triangular portal
  var z = p6 * 4.2;
  let c = vec2f(0.74 + 0.14 * sin(t * 0.36 + morph), 0.86 + 0.14 * cos(t * 0.28 - morph));
  var acc = vec3f(0.0);
  var minD = 1e4;
  for (var i = 0; i < 8; i++) {
    let denom = max(dot(z, z), 0.088);
    z = abs(z) / denom - c;
    z = ftRot(0.35 + 0.11 * sin(t * 0.24)) * z;
    let d = min(abs(z.x), abs(z.y));
    minD = min(minD, d);
    acc += ftSpectrum(colorShift + f32(i) * 0.11 + r * 1.8) * exp(-5.6 * d);
  }

  let lotus = acc * 0.28 + ftSpectrum(colorShift + minD * 2.8 + 0.34) * exp(-8.0 * minD) * 0.65;
  let tinted = mix(lotus, lotus * 0.62 + fluidDyeCol * 0.72, 0.28);
  let aperture = exp(-r * r * 7.5);
  let frames = (triOuter * 0.85 + triMid * 0.75 + triInner * 0.68 + mirrorSpokes * 0.40) * ftSpectrum(colorShift + 0.24 + r * 1.2);
  let coreJewel = ftSpectrum(colorShift + 0.52) * exp(-r * 13.0) * (0.45 + 0.28 * energy);
  return tinted * aperture * 1.42 + frames * exp(-r * 2.6) + coreJewel;
}

fn cartridge(uv: vec2f) -> vec4f {
  let aspect = U.res.x / max(U.res.y, 1.0);
  let p = vec2f((uv.x - 0.5) * aspect, uv.y - 0.5) * 2.0;

  let detail = clamp(param(0u), 0.2, 1.0);
  // The cartridge's own dials (the list and each one's ends are in lib/cartridgeTunnel.ts). Every one
  // multiplies a number that was fixed in this shader, and rests where that number was, so a look
  // saved with the tunnel as a lens (which sends the resting values) draws what it always drew.
  let folds = clamp(round(param(1u)), 3.0, 8.0);
  let roll = clamp(param(2u), 0.0, 4.0);
  let shape = vec2f(folds, clamp(param(3u), 0.0, 4.0));
  let morph = clamp(param(4u), 0.0, 2.0);
  let fogAmt = clamp(param(5u), 0.0, 3.0);
  let glowAmt = clamp(param(6u), 0.0, 3.0);
  let portalAmt = clamp(param(7u), 0.0, 2.0);
  let liquid = clamp(param(8u), 0.0, 1.0);
  let t = U.time;

  // The live liquid under the tunnel, and the two sound envelopes the portal answers to.
  //
  // Sound used to reach the whole picture here: the lens widened with the bass (fov 1.04 - 0.05 bass),
  // the hall's carving bent with bass and mid, the light veins on every wall brightened with bass and
  // energy (x0.85 to x1.60), the wall highlights with energy and the edge glow with treble. That is the
  // whole frame zooming and flashing to the music, which this app never does (read in the review of
  // 2027-01-02, item A10). Sound now reaches one place only, the portal at the far end: its frames
  // breathe with the bass and its core jewel brightens with the energy, both inside ftMandalaPortal.
  // The walls answer through the liquid instead, whose dye they wear where a hand or a drum put it.
  let fuv = fluidUv(uv);
  let centerField = safe4(textureSample(fluidField, samp, fuv));
  let bass = clamp(U.bass, 0.0, 1.0);
  let energy = clamp(U.energy, 0.0, 1.0);

  // Perfectly centered flight down the 3-fold mirror prism axis (smooth breathing roll)
  let camRoll = sin(t * 0.16) * 0.24 * roll;
  let pRot = ftRot(camRoll) * p;
  let zFlight = t * 1.80;
  let ro = vec3f(0.0, 0.0, zFlight);
  // Wide dramatic cathedral perspective so carved fractal walls rush cleanly to all 4 corners
  let fov = 1.04;
  let rd = normalize(vec3f(pRot, fov));

  // Smooth evolving fractal geometry & cohesive slow color journey across the 20s track
  let morphA = (sin(t * 0.22) * 0.52 + tanh(centerField.w * 0.45) * 0.08) * morph;
  let morphB = cos(t * 0.17) * 0.48 * morph;
  let colorCycle = t * 0.068;

  // Raymarch the 3D Menger-KIFS fractal cathedral with distance-adaptive cone LOD
  var dist = 0.04;
  var hit = false;
  var trap = vec4f(0.0);
  var glowAcc = vec3f(0.0);
  var steps = 0.0;
  let maxDist = 20.0;

  for (var i = 0; i < 68; i++) {
    let pos = ro + rd * dist;
    let res = ftMap(pos, morphA, morphB, detail, shape);
    let d = res.x;
    let eps = max(0.0012, dist * 0.0022);

    // Subtle crisp edge-glow along grazing architectural ribs (keeps shadows deep obsidian)
    let edgeSpark = 0.0042 / (abs(d) + 0.024);
    let depthFade = exp(-0.20 * dist);
    let gCol = ftSpectrum(colorCycle + res.y * 0.45 + pos.z * 0.055);
    glowAcc += gCol * edgeSpark * depthFade * 0.011;

    if (d < eps) {
      hit = true;
      trap = res;
      steps = f32(i);
      break;
    }
    if (dist > maxDist) {
      steps = f32(i);
      break;
    }
    dist += max(d * 0.80, eps * 0.85);
  }

  // Sample live ChromaGlass fluid dye symmetrically in the hall's own N-fold polar coordinates
  let hitPos = ro + rd * dist;
  let hitFold = ftFoldPolar(hitPos.xy, folds);
  let dyeUv = vec2f(
    0.5 + 0.34 * cos(atan2(hitFold.y, hitFold.x) * folds + hitPos.z * 0.18),
    0.5 + 0.34 * sin(atan2(hitFold.y, hitFold.x) * folds - hitPos.z * 0.14)
  );
  let fluidDyeRaw = max(safe3(textureSample(fluidDye, samp, clamp(dyeUv, vec2f(0.02), vec2f(0.98))).rgb), vec3f(0.0));
  let dyePeak = max(fluidDyeRaw.r, max(fluidDyeRaw.g, fluidDyeRaw.b));
  let fluidDyeNorm = select(U.col1.rgb, fluidDyeRaw / max(0.24, dyePeak), dyePeak > 0.04);

  var col = vec3f(0.0);

  if (hit) {
    let nEps = max(0.0016, dist * 0.0028);
    let nrm = ftNormal(hitPos, nEps, morphA, morphB, detail, shape);

    // Architectural beacon from the glowing portal + grazing camera rim light
    let beaconDir = normalize(vec3f(-hitPos.x * 0.42, -hitPos.y * 0.42, 1.0));
    let camDir = -rd;
    let diffBeacon = max(dot(nrm, beaconDir), 0.0);
    let diffCam = max(dot(nrm, camDir), 0.0);
    let halfVec = normalize(beaconDir + camDir);
    let spec = pow(max(dot(nrm, halfVec), 0.0), 30.0);
    let fresnel = pow(1.0 - max(dot(nrm, camDir), 0.0), 3.0);

    // Crisp 2-tap architectural AO + step crevice darkening (deep obsidian alcoves vs blazing lit bevels)
    let ao1 = clamp(ftMap(hitPos + nrm * 0.045, morphA, morphB, detail, shape).x / 0.045, 0.0, 1.0);
    let ao2 = clamp(ftMap(hitPos + nrm * 0.16, morphA, morphB, detail, shape).x / 0.16, 0.0, 1.0);
    let ao = pow(clamp(0.08 + 0.92 * (ao1 * 0.62 + ao2 * 0.38), 0.05, 1.0), 1.25);
    let crevice = exp(-steps * 0.044);

    // Cohesive 2-hue complementary jewel palette per moment (no noisy rainbow clutter!) + live ChromaGlass fluid tint
    let palIdx = colorCycle + trap.y * 0.42 + hitPos.z * 0.052 + abs(nrm.z) * 0.12;
    let jewelPrimary = ftSpectrum(palIdx);
    let jewelAccent  = ftSpectrum(palIdx + 0.42);
    let harmonyMix = mix(U.col0.rgb, mix(U.col1.rgb, U.col2.rgb, fract(trap.w * 1.1)), clamp(trap.y * 1.3, 0.0, 1.0));
    let albedo = mix(jewelPrimary, mix(harmonyMix, fluidDyeNorm, liquid), 0.35);

    // Razor-thin glowing filigree light veins & delicate mirror-seam perspective streaks
    let filigree = exp(-trap.z * 62.0) * exp(-0.10 * dist);
    let seamGlow = exp(-abs(hitFold.y) * 52.0) * exp(-0.09 * dist);
    let lightVeins = jewelAccent * (filigree * 0.85 + seamGlow * 0.55) * 0.85 * glowAmt;

    let lit = albedo * (0.09 + 0.88 * diffCam + 0.82 * diffBeacon) * ao * crevice
            + mix(jewelAccent, vec3f(1.0, 0.94, 0.80), 0.34) * spec * 1.05 * ao
            + jewelPrimary * fresnel * 0.52 * ao * crevice
            + lightVeins * (0.40 + 0.60 * ao);

    let fog = exp(-0.115 * fogAmt * dist);
    col = lit * fog;
  }

  // Luminous, razor-sharp sacred-geometry mandala portal shining straight out of the tunnel vanishing point
  let portal = ftMandalaPortal(pRot, t, morphA, colorCycle + 0.24 + energy * 0.04, fluidDyeNorm, energy, bass, folds);
  let portalVis = select(1.0, smoothstep(3.2, 11.5, dist), hit);
  col += portal * (0.22 + 0.92 * portalVis) * portalAmt + glowAcc * 0.22 * glowAmt;

  let plateCol = clamp(safe3(textureSample(plateTex, samp, uv).rgb), vec3f(0.0), vec3f(2.0));

  // Subtle radial-expanded temporal AA (11%) keeps fractal bevels razor-sharp without 30fps shimmer
  let prevUv = clamp((uv - 0.5) * 0.986 + 0.5, vec2f(0.001), vec2f(0.999));
  let prev = max(safe3(textureSample(prevFrame, samp, prevUv).rgb), vec3f(0.0));
  let smoothed = mix(col, prev * 0.90, 0.11);

  // Rich HDR jewel filmic curve: deep dark recesses, blazing saturated facets, zero white washout
  let peak = max(smoothed.r, max(smoothed.g, smoothed.b));
  let toned = smoothed * (1.20 / (1.0 + peak * 0.54));
  return vec4f(mix(plateCol, toned, clamp(U.mixAmount, 0.0, 1.0)), 1.0);
}
`,
};
