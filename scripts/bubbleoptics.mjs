#!/usr/bin/env node
/**
 * An air pocket on the projected plate is drawn whole, from its own optics,
 * and the solver's grid never shows through it (PLAN 38h-18).
 *
 *   npm run bubbleoptics             (the laws, then the lab: about 6 minutes in a cloud session)
 *   npm run bubbleoptics -- --law    (the laws alone, no browser: a second)
 *
 * What was reported (the owner, 2026-12-10): "our bubbles still look like
 * shit. They're just like 2 color gray white things that are pixelated and
 * weird." The lab showed why: each bubble was laid over the plate at the
 * Bubbles dial's strength (0.51 in the app at the looks' 0.2), so half of it
 * was the solver's hole in the dye, a polygon a grid cell to a facet with a
 * glowing edge; and what it drew itself was two levels, the plate under it
 * and a tenth of that past a fixed point of the meniscus, black on black on
 * the dye-as-light ground. lib/bubbleOptics.ts has the physics that replaced
 * it, wgsl/bubbleOptics.ts its twin. So:
 *
 *   The laws (src/lib/bubbleOptics.ts against numbers from outside it):
 *   1. Straight through the flat window: two faces at normal incidence,
 *      (1 − ((n − 1)/(n + 1))²)², nothing trapped.
 *   2. The bend for a gentle slope is the plate's own (airBend in
 *      plateTransmit.ts: 2 n (n − 1) s), so the band starts where every
 *      other slope on the plate says it does.
 *   3. Total internal reflection from s = 1/n exactly, never before: no
 *      lamp past it, and the ray is trapped from there to the angle at which
 *      the reflected ray leaves upward, s² = (1 + √(1 − 1/n²))/2.
 *   4. Nothing made: lamp + trapped + escaped never past 1, and at least
 *      1 − 2R (the inner reflection dropped, the shortcut named in the
 *      module) at every s.
 *   5. Blue bent more than red: water's index rising toward the blue
 *      (Cauchy) puts blue's critical angle nearer the window.
 *   6. On the dye-as-light ground no light is made: the wall is never past
 *      the dye at full depth, and where it traps the light it is at least
 *      the column's own (a liquid seen edge-on through more of itself).
 *   7. The shader bakes in the module's numbers (its indices, GUIDE_GAPS,
 *      the ring's share on the dye ground), not a copy of its own.
 *   7c. A ball (a pocket narrower than the gap, floating against the upper
 *      glass) lands each line from the lens where a vector Snell trace
 *      through a circle and the liquid under it does (ballSeen, 38h-16c):
 *      outward, from 0 at its middle, at the thin lens's paraxial slope.
 *      7d holds the shader to the same formula.
 *  15. The lamp a ray bent off the bulb still finds is the bulb and the
 *      condenser's stray glow round it (lampPass, 38h-16j): the glow's own
 *      level is the drops' photographed 0.15 on the screen, it never rises
 *      with the bend and still lights a ray just past the bulb, its edge inside the
 *      condenser's cone, a level plate passes the whole lamp, and the
 *      shader bakes the same numbers. (13 and 14 read the screen, so they
 *      put meniscusLight's light share on the screen's curve.)
 *  16. The wall as a mirror (38h-16l): past 45 degrees of tilt the ray the
 *      wall reflects heads down and outward, and where the glass no longer
 *      traps it (water: from 0.912 of the wall) it leaves toward the
 *      condenser, so the outline's outer thread shows the lamp by
 *      reflection: the glow from 0.943, the bulb from 0.984, the whole lamp
 *      at the outline itself, where the path through the dye is the
 *      layer's own. Never where the ring is trapped, and the shader bakes
 *      the same sine and path.
 *  17. The layer's carried light (38h-16l): the light the dye scatters into
 *      the angles the glass traps, in steady state against what the dye
 *      takes back and what the guide loses in GUIDE_GAPS gaps. Nothing in
 *      clear liquid (today's black ring stays black there, as a real air
 *      bubble's border is), linear in a trace of dye, never above its
 *      bound, falling again in dye too dark to carry light, and the dye's
 *      albedo inside the measured span of pigment ink. The shader bakes the
 *      same albedo and factor.
 *  19. One lamp for every pass (38h-16m): the satellites' splat and the
 *      plate's slope pass asked what a bent ray keeps of the bulb alone, so
 *      a speck's band went pure black where a bubble's ring keeps the
 *      condenser's glow. Both ask lampPass now: on a speck the glow lights
 *      the refracted rays from where the bulb's image leaves the aperture
 *      to where the glow's does, a ray the bulb lit is within the glow's
 *      floor of what it was, and both shaders bake the call. (The lab's
 *      reading of a speck's band, with a bulb-alone control, is
 *      satellites.mjs's last line.)
 *
 *   The lab (the real solver and plate shader, Oil & Water's settings):
 *   8. Whole: the same bubble at the dial's 0.2 and at 0.9 is the same
 *      picture inside its rim (on the old draw the window was 20% and 90%
 *      of a different picture).
 *   9. The hole never shows: the solver's hole cut at 0.75 of the radius
 *      (lagging, as a moving bubble's does) and at the full radius draw the
 *      same picture inside the rim and across the hole's ramp outside it.
 *  10. The profile on the dye-as-light ground is the trace's, at the true
 *      gap: the window is the lamp, as a pocket in black dye is in every real
 *      show (38h-19d; it was the ground, black, before); the wall dims off
 *      it before the critical angle; the trapped ring holds the liquid's light;
 *      the contact, where the reflected ray escapes, is darker than both.
 *  11. On the lamp (the default settings, the stage's full lamp): the window
 *      is the lamp as clear water shows it, and the
 *      band past the critical angle is dark.
 *  18. On the lamp, in dye, the trapped ring carries the layer's light
 *      (38h-16l): its pass channel reads what the CPU twin's meniscusLamp
 *      says for the dye beside it, and a few hundredths of that dye's own
 *      light. A coloured pigment scatters by its amount, the mean of its
 *      three depths (38h-16n), so all three are read beside the bubble.
 *      CONTROL: the same lab built with the dye's albedo at nought
 *      (no light scattered sideways) draws the same dye beside the bubble
 *      and today's black ring.
 *  20. In milk the trapped ring is lit by the haze (38h-16q): thick milk
 *      and thin, both against layerLight. The thin one is the scale's
 *      witness: thick milk is on the law's plateau, where a haze sixteen
 *      times too small draws nearly the same ring. Clear liquid stays black.
 *  21. The ring keeps its guided light under the dark-field stop and on the
 *      dye-as-light ground, and the wall mirrors the lamp there as it does
 *      on the lamp (38h-16r). On the dye ground the guided light is under a
 *      tenth of a level beside the dye's own glow, too little to read off an
 *      eight-bit picture, so the lab is built with the dye's albedo at 0.9 (a
 *      white pigment) and with it at nought, and the light between the two
 *      is held to the law at that albedo.
 *  22. The dye's own veil lifts dyed liquid by what dyeVeil says (38h-16s):
 *      deep dye, where the guided half leads, and a thin green, where the
 *      single scatter does. CONTROL: a shader with the veil's line cut out
 *      draws the same clear plate to the byte, and a lit one.
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { stripComments } from './settingscan.mjs';

/** The plate's one line that adds the dye's own veil (38h-16s): the law pins it, the lab cuts it out for its control. */
const VEIL_LINE = 'outColor = displayOf(lightOf(outColor) + lightOf(lampBg) * veil0 * U.lampGround);';
const LAW_ONLY = process.argv.includes('--law');
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const f3 = (v) => v.toFixed(3);

const out = 'node_modules/.cache/bubbleoptics-cpu.mjs';
await build({
  stdin: {
    contents: "export * from './src/lib/bubbleOptics.ts'; export { BUBBLE_OPTICS_WGSL } from './src/gpu/wgsl/bubbleOptics.ts'; export { EDGE_LIGHT_WGSL } from './src/gpu/wgsl/plateTransmit.ts'; export { SAT_SPLAT_WGSL } from './src/gpu/wgsl/satellites.ts'; export { speckRay } from './src/lib/satellites.ts'; export { CAUCHY_OIL, CAUCHY_WATER, cauchy } from './src/lib/optics.ts'; export { DISH_GAP_FIELD_UV, DISH_REST_GAP } from './src/lib/turntable.ts';",
    resolveDir: '.', loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const B = await import(`../${out}`);

console.log('The laws');
const nG = B.N_WATER_RGB[1];
// 1. The window.
{
  const r = B.meniscusRay(0, nG);
  const R0 = ((nG - 1) / (nG + 1)) ** 2;
  check('1. the flat window passes two faces at normal incidence, nothing trapped',
    Math.abs(r.lamp - (1 - R0) ** 2) < 1e-9 && r.guided === 0 && r.sinOut === 0 && r.share === 0,
    `${f3(r.lamp)} against ${f3((1 - R0) ** 2)}`);
}
// 2. The gentle slope's bend.
{
  const plate = readFileSync('src/gpu/wgsl/plateTransmit.ts', 'utf8');
  const has = /fn airBend\(s: f32\) -> f32 \{ return 2\.0 \* N_WATER \* \(N_WATER \/ N_AIR - 1\.0\) \* s \/ DROP_NA; \}/.test(plate);
  const s = 0.005, r = B.meniscusRay(s, 1.333);
  const want = 2 * 1.333 * (1.333 - 1) * s;
  check('2. a gentle slope bends as the plate\'s airBend says', has && Math.abs(r.sinOut / want - 1) < 0.01,
    `${(r.sinOut).toExponential(3)} against ${want.toExponential(3)}${has ? '' : ' (airBend not found as written)'}`);
}
// 3. Total internal reflection and the trapped zone.
{
  const sc = 1 / nG, sEsc = Math.sqrt((1 + Math.sqrt(1 - 1 / (nG * nG))) / 2);
  const before = B.meniscusRay(sc - 1e-4, nG), after = B.meniscusRay(sc + 1e-4, nG);
  const mid = B.meniscusRay(0.5 * (sc + sEsc), nG), past = B.meniscusRay(sEsc + 1e-3, nG), inside = B.meniscusRay(sEsc - 1e-3, nG);
  check('3. total internal reflection from s = 1/n, not before; trapped up to the escape angle',
    before.lamp + (before.sinOut >= 1 ? 1 : 0) > 0 && after.lamp === 0 && Math.abs(mid.guided - 1) < 1e-9 && inside.guided === 1 && past.guided === 0 && past.escaped === 1,
    `critical s ${f3(sc)}, escape s ${f3(sEsc)}`);
}
// 4. Nothing made.
{
  let worst = 0, least = 1;
  for (let i = 0; i <= 1000; i++) {
    const s = i / 1000;
    for (const n of B.N_WATER_RGB) {
      const r = B.meniscusRay(s, n);
      const sum = r.lamp + r.guided + r.escaped;
      const R = B.fresnelOut(s, n);
      worst = Math.max(worst, sum);
      least = Math.min(least, sum - (1 - 2 * R) + 1);
    }
  }
  check('4. lamp + trapped + escaped never past 1, never short of 1 − 2R', worst <= 1 + 1e-9 && least >= 1 - 1e-9, `largest sum ${worst.toFixed(6)}`);
}
// 5. Dispersion.
{
  const [nR, , nB] = B.N_WATER_RGB;
  const want = B.cauchy(B.CAUCHY_WATER.a, B.CAUCHY_WATER.b, 589);
  check('5. blue bent more than red; water at the sodium line from Cauchy\'s fit', nB > nR && 1 / nB < 1 / nR && Math.abs(want - 1.333) < 0.002,
    `n ${B.N_WATER_RGB.map((v) => v.toFixed(4)).join(' / ')}, 589 nm ${want.toFixed(4)}`);
}
// 6. The dye-as-light wall.
{
  let made = 0, short = Infinity;
  const sc = 1 / nG, sEsc = Math.sqrt((1 + Math.sqrt(1 - 1 / (nG * nG))) / 2);
  for (const a of [0.05, 0.3, 0.6, 0.95]) {
    const full = 1 - Math.pow(1 - a, B.GUIDE_GAPS);
    for (let i = 0; i <= 200; i++) {
      const s = i / 200, g = B.meniscusLight(s, nG, a).glow;
      made = Math.max(made, g - full);
      if (s > sc + 0.01 && s < sEsc - 0.01) short = Math.min(short, g - a);
    }
  }
  check('6. the wall never past the dye at full depth, and the trapped ring at least the column', made <= 1e-9 && short >= 0, `most past full ${made.toExponential(1)}, least over the column ${f3(short)}`);
}
// 7. The twin's numbers.
{
  const w = B.BUBBLE_OPTICS_WGSL;
  const n = w.match(/const N_WATER_RGB: vec3f = vec3f\(([^)]*)\)/);
  const g = w.match(/const GUIDE_GAPS: f32 = ([0-9.]+)/);
  const ring = w.match(/const AIR_RING_ON_DYE: f32 = ([0-9.]+)/);
  const nOk = n && n[1].split(',').map(Number).every((v, i) => Math.abs(v - B.N_WATER_RGB[i]) < 1e-6);
  check('7. the shader bakes in the module\'s indices, GUIDE_GAPS and ring share', nOk && g && +g[1] === B.GUIDE_GAPS && ring && +ring[1] === B.AIR_RING_ON_DYE,
    n ? `n ${n[1]}` : 'not found');
  const no = w.match(/const N_OIL_RGB: vec3f = vec3f\(([^)]*)\)/);
  const noOk = no && no[1].split(',').map(Number).every((v, i) => Math.abs(v - B.N_OIL_RGB[i]) < 1e-6);
  const wantOil = B.cauchy(B.CAUCHY_OIL.a, B.CAUCHY_OIL.b, 589);
  const idx0 = B.bubbleIndexRgb(0), idx1 = B.bubbleIndexRgb(1);
  const mixOk = idx0.every((v, i) => v === B.N_WATER_RGB[i]) && idx1.every((v, i) => Math.abs(v - B.N_OIL_RGB[i]) < 1e-9);
  check('7b. oil\'s index from Cauchy (~1.47 at 589 nm) is baked into the shader and mixed at 0 and 1',
    noOk && Math.abs(wantOil - 1.47) < 0.002 && mixOk,
    `nOil ${B.N_OIL_RGB.map((v) => v.toFixed(4)).join(' / ')}, 589 nm ${wantOil.toFixed(4)}`);
}
// 7c. Where a ball shows the liquid beneath it (38h-16c).
{
  /*
    ballSeen against a trace that shares nothing with it: vectors, not
    angles. A circle of radius 1 touching the upper glass (centre at
    z = -1), the lower glass at z = -2/ball; a line from the lens straight
    down at x = s, refracted by Snell's law in vector form wherever it
    crosses the circle (liquid n into air, air back into liquid), run to
    the middle of the liquid under the ball. That middle's x is where the
    dye the line sees sits; ballSeen must land it within a thousandth of a
    radius. Then the paraxial slope, (2n - 1) + (1/ball - 1)·2(n - 1),
    which a thin diverging lens of that power over that depth gives.
  */
  const refract = (d, nrm, eta) => {
    // d unit, nrm unit facing against d, eta = n1/n2.
    const c = -(d[0] * nrm[0] + d[1] * nrm[1]);
    const k = 1 - eta * eta * (1 - c * c);
    if (k < 0) return null;
    const t = eta * c - Math.sqrt(k);
    const v = [eta * d[0] + t * nrm[0], eta * d[1] + t * nrm[1]];
    const l = Math.hypot(v[0], v[1]);
    return [v[0] / l, v[1] / l];
  };
  const trace = (s, n, ball) => {
    const zIn = -1 + Math.sqrt(1 - s * s);
    const nIn = [s, zIn + 1];
    let d = refract([0, -1], nIn, n);
    if (!d) return null;
    // The far crossing of the circle from (s, zIn) along d.
    const ox = s, oz = zIn + 1;
    const b = ox * d[0] + oz * d[1];
    const t = -2 * b;
    const ex = s + t * d[0], ez = zIn + t * d[1];
    const nOut = [-ex, -(ez + 1)];
    d = refract(d, nOut, 1 / n);
    if (!d || d[1] >= 0) return null;
    const bottom = -2 / ball;
    const mid = (ez + bottom) / 2;
    return ex + (mid - ez) / d[1] * d[0];
  };
  let worst = 0, at = 0, mono = true, under = false, prev = -1;
  for (const ball of [0.3, 0.5, 0.7, 0.95]) {
    for (let i = 0; i <= 60; i++) {
      const s = (i / 60) * 0.6;
      const want = trace(s, nG, ball);
      const got = B.ballSeen(s, nG, ball);
      if (want != null && Math.abs(got - want) > worst) { worst = Math.abs(got - want); at = s; }
      if (i > 0 && got <= prev) mono = false;
      if (got < s - 1e-12) under = true;
      prev = got;
    }
    prev = -1;
  }
  const ball = 0.7, h = 1e-4;
  const slope = B.ballSeen(h, nG, ball) / h;
  const wantSlope = (2 * nG - 1) + (1 / ball - 1) * 2 * (nG - 1);
  check('7c. a ball lands its lines where a vector trace through it does, outward, from 0 at its middle',
    worst < 1e-3 && mono && !under && B.ballSeen(0, nG, 0.7) === 0 && Math.abs(slope / wantSlope - 1) < 1e-3,
    `worst ${worst.toExponential(1)} radii at s ${f3(at)}; slope at the middle ${f3(slope)} (paraxial ${f3(wantSlope)}); s 0.5 at ball 0.7 lands ${f3(B.ballSeen(0.5, nG, 0.7))} radii out`);
  const w = B.BUBBLE_OPTICS_WGSL;
  check('7d. the shader has ballSeen\'s twin', /fn ballSeen\(s: f32, n: f32, ball: f32\) -> f32/.test(w)
    && /let e = min\(2\.0 \* ta - th, 1\.5707963\);/.test(w)
    && /return sin\(e\) \+ 0\.5 \* below \* tan\(2\.0 \* \(ta - th\)\);/.test(w), '');
  // 15. The lamp a ray bent off the bulb still finds (38h-16j): the
  // condenser's stray glow. Its far floor is the drops' photographed 0.15 on
  // the screen, its edge sits inside the condenser's cone (a 35-45 degree
  // half-angle for the overhead's Fresnel lens, 30-45 allowed), a level
  // plate still passes the whole lamp, and the shader bakes these numbers.
  {
    const floorDisplay = Math.pow(B.LAMP_STRAY_FLOOR, 1 / 2.2);
    const glowDeg = (Math.asin(B.LAMP_STRAY_FILL * B.BUBBLE_NA) * 180) / Math.PI;
    const level = B.lampPass(0);
    // Past the bulb's image the ring still finds some glow, and the lamp
    // never rises as the bend grows.
    let mono = true, prev = 2;
    for (let i = 0; i <= 400; i++) { const v = B.lampPass((i / 400) * (B.LAMP_STRAY_FILL + 1.2)); if (v > prev + 1e-12) mono = false; prev = v; }
    const pastBulb = B.lampPass(B.BUBBLE_BULB_FILL + 1);
    const w = B.BUBBLE_OPTICS_WGSL;
    const baked = /fn lampPass\(d: vec3f\) -> vec3f/.test(w)
      && w.includes(B.LAMP_BULB_W.toFixed(6)) && w.includes(B.LAMP_STRAY_W.toFixed(6)) && w.includes(B.LAMP_STRAY_FILL.toFixed(6))
      && /displayOf\(lampW \* lampPass\(sinOut \/ DROP_NA\)\)/.test(w);
    check('15. the ring sees the condenser\'s glow: its floor the drops\' 0.15 on the screen, its edge in the condenser\'s cone, a level plate whole, baked in the shader',
      Math.abs(floorDisplay - 0.15) <= 0.01 && glowDeg >= 30 && glowDeg <= 45 && Math.abs(level - 1) < 1e-9 && mono && pastBulb > 0 && pastBulb < B.LAMP_STRAY_FLOOR && B.lampPass(B.LAMP_STRAY_FILL + 1.01) === 0 && baked,
      `floor ${B.LAMP_STRAY_FLOOR.toFixed(5)} of the light, ${floorDisplay.toFixed(4)} on the screen; glow to ${glowDeg.toFixed(1)} deg; level plate ${level.toFixed(6)}; just past the bulb ${pastBulb.toFixed(5)}; shader ${baked ? 'baked' : 'NOT baked'}`);
  }

  // 16. The wall as a mirror. The lens's ray, traced back, meets the wall at the tilt's own angle and its mirrored
  // share leaves along (sin 2φ, cos 2φ): past 45° that is down and outward, toward the lamp. Nothing here is fitted:
  // the places are Snell's law at the glass and the lamp's two discs.
  {
    const w = B.BUBBLE_OPTICS_WGSL;
    const firstDown = (n) => { for (let i = 0; i <= 1000; i++) if (B.meniscusRay(i / 1000, n).down > 0) return i / 1000; return NaN; };
    let ok = true, glowAt = NaN, bulbAt = NaN;
    for (let i = 0; i <= 1000; i++) {
      const s = i / 1000, r = B.meniscusRay(s, nG);
      const trapped = 2 * s * Math.sqrt(1 - s * s) >= 1 / nG;
      if (r.down > 0) {
        ok = ok && s > Math.SQRT1_2 && !trapped && r.down <= r.escaped + 1e-12 && r.sinDown >= 0 && r.sinDown < 1 && r.downPath >= 0.5 * r.share - 1e-12;
        const d = r.sinDown / B.BUBBLE_NA;
        if (Number.isNaN(glowAt) && B.lampPass(d) > 0) glowAt = s;
        if (Number.isNaN(bulbAt) && d < B.BUBBLE_BULB_FILL + 1) bulbAt = s;
      } else {
        ok = ok && r.sinDown === 0 && r.downPath === 0;
      }
    }
    const first = firstDown(nG), firstOil = firstDown(B.N_OIL_RGB[1]);
    const edge = B.meniscusRay(1, nG), edgeLamp = B.meniscusLamp(1, nG, 1.5);
    // At the outline the wall stands upright: the mirror is whole, the ray runs straight down the layer, and the
    // pocket's last thread is the dye beside it (one gap of dye over the whole lamp), so no seam is drawn there.
    const seam = Math.abs(edge.down - 1) < 1e-9 && edge.sinDown === 0 && Math.abs(edge.downPath - 1) < 1e-9 && Math.abs(edgeLamp.mirror - Math.exp(-1.5)) < 1e-6;
    const baked = /let sinM = n \* \(2\.0 \* ss \* ci\);/.test(w) && /displayOf\(lampM \* mirrorPass\)/.test(w) && w.includes('let mirrorPass = mix(lampPass(sinM / DROP_NA), ')
      && /pathM = 0\.5 \* \(share \+ \(2\.0 - share\) \/ max\(2\.0 \* ss \* ss - 1\.0, 1e-3\)\)/.test(w)
      // The review of this law found two ways to put the mirror out in the shader with every line above still
      // matching: its condition (past 45° of tilt and not trapped) turned to never, or the term dropped where
      // the stop crossfades it to the ring light. The lab law (18) reads the layer's light alone, so neither
      // would have shown there. Both lines are pinned as they stand.
      && w.includes('let lampM = select(vec3f(0.0), Rf, vec3<bool>(ss > ci) & (sinM < vec3f(1.0)));')
      && w.includes('let lampMirror = lampC * pow(thr, vec3f(pathM)) * mix(mirror, ringM, dfOn);');
    check('16. the wall mirrors the lamp only where its reflected ray leaves the glass downward: the outline\'s outer thread, whole at the outline',
      ok && first > 0.905 && first < 0.92 && firstOil > 0.925 && firstOil < 0.94 && glowAt > 0.935 && glowAt < 0.95 && bulbAt > 0.978 && bulbAt < 0.99 && seam && baked,
      `water: leaves from s ${first.toFixed(3)}, the glow from ${glowAt.toFixed(3)}, the bulb from ${bulbAt.toFixed(3)}; oil leaves from ${firstOil.toFixed(3)}; at the outline mirror ${edge.down.toFixed(3)} over ${edge.downPath.toFixed(3)} gap; shader ${baked ? 'baked' : 'NOT baked'}`);
  }

  // 17. The layer's carried light: what the dye scatters into the trapped angles, kept until the dye takes it back or
  // the guide loses it. The control inside the law is clear liquid, where there is nothing to scatter and the trapped
  // ring is today's black.
  {
    const w = B.BUBBLE_OPTICS_WGSL;
    const A = B.DYE_ALBEDO, kept = Math.sqrt(1 - 1 / (nG * nG));
    const bound = B.LAMP_WHOLE * B.BUBBLE_NA ** 2 / (4 * nG * nG) * A / (1 - A * kept);
    let ok = B.layerLight(0, nG) === 0, top = 0, topX = 0, prev = 0;
    for (let i = 1; i <= 2000; i++) {
      const x = i / 100, v = B.layerLight(x, nG);
      ok = ok && v > 0 && v < bound && (x > 0.5 || v > prev);
      if (v > top) { top = v; topX = x; }
      prev = v;
    }
    const linear = B.layerLight(2e-4, nG) / B.layerLight(1e-4, nG);
    const dark = B.layerLight(20, nG), hazy = B.layerLight(0, nG, 0.5);
    const clear = B.meniscusLamp(0.8, nG, 0), dyed = B.meniscusLamp(0.8, nG, 1.93);
    const black = clear.through === 0 && clear.mirror === 0 && clear.layer === 0;
    const lit = dyed.through === 0 && dyed.mirror === 0 && dyed.layer > 0 && dyed.layer < top;
    const baked = w.includes(`const DYE_ALBEDO: f32 = ${A.toFixed(6)};`) && /fn layerLight\(x: vec3f, n: vec3f, haze: f32\) -> vec3f/.test(w)
      && w.includes(`${(B.LAMP_WHOLE * B.BUBBLE_NA ** 2 / 4).toFixed(6)} / (n * n)`)
      && /displayOf\(guided \* layerLight\(-log\(lightOf\(thr\)\), n, bubbleHaze\) \* layerSrc\)/.test(w)
      && /let lampT = displayOf\(lightOf\(lampIn \* mix\(bulb, ring, dfOn\)\) \+ lightOf\(lampMirror\) \+ lightOf\(lampLayer\) \+ spill \+ landed\);/.test(w);
    check('17. the layer\'s carried light is nothing in clear liquid, linear in a trace of dye, under its bound, and the dye\'s albedo is pigment ink\'s',
      ok && black && lit && Math.abs(linear - 2) < 0.02 && top > 2 * dark && hazy > 0 && A > 0.1 && A < 0.2 && baked,
      `albedo ${A}; most ${top.toFixed(6)} of the light at ${topX.toFixed(2)} of dye (bound ${bound.toFixed(6)}), ${dark.toFixed(6)} in dye of 20; the lab's dye at s 0.8: ${(255 * Math.pow(dyed.layer, 1 / 2.2)).toFixed(2)} of 255; clear water ${clear.layer}; shader ${baked ? 'baked' : 'NOT baked'}`);
  }
  // 19. One lamp for every pass (38h-16m). The satellites' splat and the plate's slope pass asked what a bent ray
  // keeps of the bulb alone, so the band of a speck whose rays leave the bulb's image went pure black where a
  // bubble's ring, since 38h-16j, keeps the condenser's glow. Both ask lampPass now. Walked over a speck's refracted
  // rays: the glow lights those from where the bulb's image leaves the aperture (1.9 radii) to where the glow's does
  // (3.36), never above the glow's floor, and a ray the bulb did light moves by no more than that floor (the 8% the
  // glow takes from the bulb, less what it gives back). The slope pass reads the same share on the screen's curve.
  {
    const bulbAlone = (d) => B.pupilPass(d, B.BUBBLE_BULB_FILL);
    let from = 0, to = 0, most = 0, same = true;
    for (let i = 1; i < 749; i++) {
      const sp = i / 1000, r = B.speckRay(sp), now = B.lampPass(r.bend), was = bulbAlone(r.bend);
      if (was === 0 && now > 0) { if (!from) from = sp; to = sp; most = Math.max(most, r.share * now); }
      if (was > 0 && Math.abs(now - was) > B.LAMP_STRAY_FLOOR + 1e-9) same = false;
    }
    const edge = (d) => Math.pow(B.lampPass(d), 1 / 2.2);
    const e = B.EDGE_LIGHT_WGSL, sat = B.SAT_SPLAT_WGSL;
    const baked = /let p = pupilPass\(vec3f\(bend, 0\.0, 0\.0\), vec3f\(CAMERA_FILL\)\);/.test(e)
      && /return mix\(displayOf\(lampPass\(vec3f\(bend\)\)\)\.x, p\.x \/ p\.y, cam\);/.test(e)
      && sat.split('fn lampPass(d: vec3f) -> vec3f').length === 2 && sat.includes(B.LAMP_STRAY_FILL.toFixed(6))
      && /let keep = lampPass\(vec3f\(bend\)\)\.x;/.test(sat);
    check('19. the satellites and the plate\'s slopes see the bubbles\' lamp: the glow lights a speck\'s band past the bulb, the bulb\'s own rays are as they were, baked in both shaders',
      from > 0.5 && from < 0.6 && to > 0.65 && to < 0.72 && most > 0.005 && most < B.LAMP_STRAY_FLOOR && same
      && Math.abs(edge(0) - 1) < 1e-9 && bulbAlone(2.2) === 0 && edge(2.2) > 0.05 && edge(2.2) <= 0.16 && edge(B.LAMP_STRAY_FILL + 1.01) === 0 && baked,
      `a speck's band s ${from.toFixed(3)} to ${to.toFixed(3)}, most ${most.toFixed(5)} of the light (floor ${B.LAMP_STRAY_FLOOR.toFixed(5)}); a slope bent 2.2 radii ${edge(2.2).toFixed(3)} on the screen (bulb alone ${bulbAlone(2.2).toFixed(3)}); ${baked ? 'both shaders baked' : 'NOT baked'}`);
  }

  // 20l–22l. Milk haze, dark-field/dye-ground guide & mirror, and direct dye veil (PLAN 38h-16q, 38h-16r, 38h-16s).
  {
    // Comments out first, so a line that has been commented away does not count as baked.
    const w = stripComments(B.BUBBLE_OPTICS_WGSL);
    const plate = (name) => stripComments(readFileSync(`src/gpu/wgsl/plate/${name}.ts`, 'utf8'));
    const drops = plate('bubblesDrops'), shared = plate('shared'), layer0 = plate('layer0');
    const hazeBaked = /var<private> bubbleHaze: f32 = 0\.0;/.test(w) && /layerLight\(-log\(lightOf\(thr\)\), n, bubbleHaze\)/.test(w)
      && drops.includes('bubbleHaze = scB * 2.0 * rho * ${(DISH_METRES * 1000).toFixed(1)};');
    check('20l. milk haze reaches layerLight and is baked in the bubble shader (38h-16q)',
      B.layerLight(0, nG, 4.0) > B.layerLight(1.93, nG, 0) * 5 && B.layerLight(0, nG, 0) === 0 && hazeBaked,
      `milk haze 4.0: ${B.layerLight(0, nG, 4.0).toFixed(6)} of light, clear 0, shader ${hazeBaked ? 'baked' : 'NOT baked'}`);

    const ringIrr = B.darkRingWhole(1.1, 1.5, 2.0, B.BUBBLE_BULB_FILL);
    const ringBaked = w.includes('let layerSrc = mix(vec3f(1.0), ringIrr *')
      && /layerLight\(-log\(lightOf\(thr\)\), n, bubbleHaze\) \* layerSrc/.test(w)
      && w.includes('let onDye = displayOf(lightOf(glow) + lightOf(lampDirect) + landed + lightOf(lampMirror) + lightOf(lampLayer));')
      // The dye beside the bubble is read on that ground too: asked for before the loop that reads it, dropped after.
      // (The black light asks for it as well, 62-1: any lamp's own half may stand in the guard, the bubble's must.)
      && /if \(U\.lampGround > 0\.001 \|\| U\.glow > 0\.001 \|\| (?:U\.uvLamp > 0\.001 \|\| )?wantThrough\) \{ dyeThrough = lampThrough\(unit, amount\); \}/.test(shared)
      && /wantThrough = true;\s*for \(var ri = 0;[\s\S]*?inThrough = dyeThrough;[\s\S]*?wantThrough = false;/.test(drops);
    check('21l. dark-field ring irradiance and dye-ground mirror/layer terms are baked (38h-16r)',
      Math.abs(ringIrr - 2.79 / 0.81) < 1e-9 && ringBaked,
      `white ring irradiance ${ringIrr.toFixed(4)} of bulb, shader ${ringBaked ? 'baked' : 'NOT baked'}`);

    const kept = Math.sqrt(1 - 1 / (nG * nG));
    const v1 = B.dyeVeil(1e-4, nG), v2 = B.dyeVeil(2e-4, nG), x = 1.93, t = Math.exp(-x);
    const wantV = B.LAMP_WHOLE * B.BUBBLE_NA ** 2 / (4 * nG * nG) * B.DYE_ALBEDO * x * t + B.DYE_ALBEDO * kept * (1 - t) * B.layerLight(x, nG, 0);
    /*
      The pigment's scatter (38h-16n), written out here and not read from dyeScatter: its amount is the mean of the
      three depths, the same in every channel, and no channel sends on more than it takes from the beam. The dyes:
      the lab's magenta, a grey (which must keep the old law to the last digit) and one that takes red alone, whose
      green and blue meet the limit. A depth under nought is no dye.
    */
    const A = B.DYE_ALBEDO, pig = (d) => d.map((v) => Math.min(A * (d[0] + d[1] + d[2]) / 3, v));
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-12);
    const mag = [6.9, 1.93, 2.7], redOnly = [12, 0.3, 0.3];
    const scatterOk = [mag, redOnly].every((d) => near(B.dyeScatter(d), pig(d))) && near(B.dyeScatter([x, x, x]), [A * x, A * x, A * x])
      && near(B.dyeScatter([-1, 0, 0]), [0, 0, 0]) && B.dyeScatter(redOnly)[1] === 0.3 && B.dyeScatter(mag)[1] > 1.5 * A * mag[1] && B.dyeScatter(mag)[0] < A * mag[0];
    const sG = pig(mag)[1], om = sG / (x + 1 / B.GUIDE_GAPS), lead = B.LAMP_WHOLE * B.BUBBLE_NA ** 2 / (4 * nG * nG);
    const layerP = lead * om / (1 - om * kept) * (1 - t) / x, wantP = lead * sG * t + sG / x * kept * (1 - t) * layerP;
    const pigmentOk = scatterOk && Math.abs(B.layerLight(x, nG, 0, sG) - layerP) < 1e-12 && Math.abs(B.dyeVeil(x, nG, sG) - wantP) < 1e-12;
    const veilBaked = /fn dyeVeil\(x: vec3f, n: vec3f\) -> vec3f/.test(w)
      && /fn dyeScatter\(x: vec3f\) -> vec3f \{\s*let dye = max\(x, vec3f\(0\.0\)\);\s*let s = DYE_ALBEDO \* dot\(dye, vec3f\(1\.0 \/ 3\.0\)\);\s*return min\(vec3f\(s\), dye\);\s*\}/.test(w)
      && w.includes('let w = (dyeScatter(dye) + vec3f(max(haze, 0.0))) / (ext + vec3f(1.0 / GUIDE_GAPS));')
      && w.includes('let s = dyeScatter(dye);') && /let single = [\d.]+ \/ \(n \* n\) \* s \* t;/.test(w)
      && w.includes('let fromGuide = s * mean * kept * layerLight(dye, n, 0.0);')
      && w.includes('return single + fromGuide;') && layer0.includes('dyeVeil(-log(lightOf(') && layer0.includes(VEIL_LINE);
    check('22l. direct dye veil is zero in clear liquid, linear in a trace, matches single+guided scatter, and a coloured pigment scatters by its amount (38h-16s, 38h-16n)',
      B.dyeVeil(0, nG) === 0 && Math.abs(v2 / v1 - 2) < 0.02 && Math.abs(B.dyeVeil(x, nG) - wantV) < 1e-12 && pigmentOk && veilBaked,
      `at x=${x}: ${B.dyeVeil(x, nG).toFixed(6)} of light (${(255 * Math.pow(B.dyeVeil(x, nG), 1 / 2.2)).toFixed(2)} of 255); the magenta's green scatters ${B.dyeScatter(mag)[1].toFixed(3)} of ${x} (a grey's ${(A * x).toFixed(3)}), the pigment law ${pigmentOk ? 'holds' : 'BROKEN'}; shader ${veilBaked ? 'baked' : 'NOT baked'}`);
  }
}

if (!LAW_ONLY) {
  const { openLab } = await import('./lab.mjs');
  console.log('The lab');
  const { page, close } = await openLab();
  try {
    const N = 192, SIZE = 512, ZOOM = 4, CELLS = 10;
    const runOn = (pg) => (opts) => pg.evaluate(async ({ N, SIZE, ZOOM, CELLS, opts }) => {
      await lab.create(N, N);
      const look = lab.look('oil-and-water').settings;
      // Line 11 draws on the defaults, whose lamp is the stage's full white; Oil & Water's lamp is dimmed for its dye light.
      const s = { ...(opts.plain ? {} : look), bubbleGlow: 0, bubbleTint: 0, ...opts.settings };
      const DT = look.globalSpeed * 0.2;
      const over = { thinGap: 1, dt: DT };
      lab.dyeDisc(0.5, 0.5, opts.disc, [0.9, 0.25, 0.35], opts.amount);
      lab.flush(DT); await lab.step(10, over);
      const u = (Math.floor(0.5 * N) + 0.37) / N, v = (Math.floor(0.5 * N) + 0.61) / N;
      const lay = (r) => lab.solver().setBubbles(new Float32Array([u, v, r / N, 1]), 1, new Float32Array([0, 0, 1.3, 0.5]));
      lay(CELLS * opts.lag);
      await lab.step(20, { ...over, bubbleClear: 1 });
      lay(CELLS);
      await lab.step(1, { ...over, bubbleClear: 0 });
      const p = await lab.render(SIZE, s, { zoom: ZOOM, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: opts.strength });
      return { px: Array.from(new Uint8ClampedArray(p)), u, v };
    }, { N, SIZE, ZOOM, CELLS, opts });
    const run = runOn(page);
    const PER = SIZE * 1.5 * ZOOM, cell = PER / N, R = CELLS * cell;
    const rho = 0.5 * B.DISH_GAP_FIELD_UV * B.DISH_REST_GAP * PER;     // the real half gap at rest, px (wgsl/bubbleOptics.ts airHalfGap)
    const lumOf = (px) => (x, y) => {
      const x0 = Math.floor(x - 0.5), y0 = Math.floor(y - 0.5), fx = x - 0.5 - x0, fy = y - 0.5 - y0;
      const at = (i, j) => { const k = 4 * (i + j * SIZE); return 0.299 * px[k] + 0.587 * px[k + 1] + 0.114 * px[k + 2]; };
      return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
    };
    const centreOf = (r) => [SIZE / 2 + (r.u - 0.5) * PER, SIZE / 2 - (r.v - 0.5) * PER];
    // One channel of the picture, read as lumOf reads the luma: the ring's light is the dye's pass colour, and a
    // luma would weigh three different depths of dye into one number.
    const chanOf = (px, ch) => (x, y) => {
      const x0 = Math.floor(x - 0.5), y0 = Math.floor(y - 0.5), fx = x - 0.5 - x0, fy = y - 0.5 - y0;
      const at = (i, j) => px[4 * (i + j * SIZE) + ch];
      return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
    };
    const circle = (lum, c, rad) => { let m = 0; for (let k = 0; k < 192; k++) { const t = (k / 192) * Math.PI * 2; m += lum(c[0] + Math.cos(t) * rad, c[1] + Math.sin(t) * rad) / 192; } return m; };
    // The most two pictures differ within `reach` px of the centre.
    const diff = (a, b, c, reach) => {
      let most = 0;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        if (Math.hypot(x + 0.5 - c[0], y + 0.5 - c[1]) > reach) continue;
        const k = 4 * (x + y * SIZE);
        for (let ch = 0; ch < 3; ch++) most = Math.max(most, Math.abs(a.px[k + ch] - b.px[k + ch]));
      }
      return most;
    };
    if (R + 4 * cell > SIZE / 2 - 4) throw new Error(`bubbleoptics: the bubble and its surround (${(R + 4 * cell).toFixed(0)} px) do not fit a ${SIZE} px frame`);

    const base = { disc: 0.45, amount: 1.3, lag: 1, strength: 0.51, settings: {} };
    const whole = await run(base);
    const c = centreOf(whole);
    // 8. Whole.
    {
      const faint = await run({ ...base, strength: 0.2 }), strong = await run({ ...base, strength: 0.9 });
      const d = diff(faint, strong, c, R - 1);
      // The control: the dial does reach the plate (at 0 no bubble is drawn, the grid's hole shows).
      const off = await run({ ...base, strength: 0 });
      const d0 = diff(faint, off, c, R - 1);
      check('8. the dial at 0.2 and at 0.9 draw the same bubble inside its rim', d <= 2 && d0 > 40, `most a channel differs ${d} (≤ 2); at 0, ${d0} from 0.2 (> 40, the dial reaches the plate)`);
    }
    // 9. The hole never shows.
    {
      const lag = await run({ ...base, lag: 0.75 });
      const d = diff(whole, lag, c, R + 2 * cell);
      // The control: the holes themselves differ (the bubbles drawn off, the plate's hole shows).
      const h1 = await run({ ...base, strength: 0 }), h75 = await run({ ...base, lag: 0.75, strength: 0 });
      const dh = diff(h1, h75, c, R + 2 * cell);
      check('9. a hole cut at 0.75 of the radius and at the full one draw the same, inside and across the ramp', d <= 6 && dh > 20, `most a channel differs ${d} (≤ 6); the two holes themselves ${dh} (> 20)`);
    }
    // 11's plate first: clear water on the lamp, which 10a's window is read against.
    const lamp = await run({ ...base, amount: 0, plain: true, settings: { lampGround: 1 } });
    const lampWindow = circle(lumOf(lamp.px), centreOf(lamp), 0.5 * (R - rho));
    // 10. The profile on the dye-as-light ground.
    {
      // The same plate with no dye laid: everywhere the ground (Oil & Water's is a dim teal, not black).
      const bare = await run({ ...base, amount: 0 });
      const lum = lumOf(whole.px);
      const flat = R - rho;
      const at = (s) => circle(lum, c, flat + s * rho);
      const windowL = circle(lum, c, 0.5 * flat);
      const liquid = circle(lum, c, R + 4 * cell);
      let peakS = 0, peak = -1;
      for (let s = 0.02; s <= 0.98; s += 0.01) { const l = at(s); if (l > peak) { peak = l; peakS = s; } }
      const sc = 1 / nG, sEsc = Math.sqrt((1 + Math.sqrt(1 - 1 / (nG * nG))) / 2);
      // The trapped ring (2.5 px wide at this zoom) and the contact, each 0.8 px in from its ends: past the pixel's four samples (±0.375 px) and the bilinear read.
      let trapped = 0, nT = 0; for (let s = sc + 0.8 / rho; s <= sEsc - 0.8 / rho; s += 0.2 / rho) { trapped += at(s); nT++; }
      trapped /= Math.max(nT, 1);
      const contact = at(0.5 * (sEsc + 1));
      // The ground with no dye, round the bubble (inside it the bare plate's bubble is the lamp too).
      const groundL = circle(lumOf(bare.px), c, R + 4 * cell);
      let dim = Infinity, dimS = 0; for (let s = 0.02; s <= sc; s += 0.01) { const l = at(s); if (l < dim) { dim = l; dimS = s; } }
      check('10a. the window is the lamp, as through air in black dye (38h-19d), not the ground', Math.abs(windowL - lampWindow) <= 0.08 * lampWindow && windowL > groundL + 60,
        `window ${windowL.toFixed(1)}, the lamp's window on the lamp ground ${lampWindow.toFixed(1)} (within 8%), the plate's ground round it with no dye ${groundL.toFixed(1)} (60 under), the liquid ${liquid.toFixed(0)}`);
      check('10b. the wall dims off the window before the critical angle, the bend walking the bulb off the lens', dim < windowL - 40 && dimS < sc,
        `least ${dim.toFixed(0)} at s ${dimS.toFixed(2)} (critical ${sc.toFixed(3)}), window ${windowL.toFixed(0)}; brightest ${peak.toFixed(0)} at s ${peakS.toFixed(2)}`);
      check('10c. the trapped ring holds the liquid\'s light', nT >= 2 && trapped >= 0.9 * liquid, `ring ${trapped.toFixed(0)} against the liquid ${liquid.toFixed(0)} (${nT} circles)`);
      check('10d. the contact is darker than the trapped ring and the liquid', contact < trapped - 4 && contact < liquid - 4, `contact ${contact.toFixed(0)}, ring ${trapped.toFixed(0)}, liquid ${liquid.toFixed(0)}`);
    }
    // 11. On the lamp.
    {
      // Clear water: no dye laid, so round the bubble the lamp through water alone (run above).
      const lum = lumOf(lamp.px);
      const cl = centreOf(lamp);
      const windowL = circle(lum, cl, 0.5 * (R - rho));
      const clear = circle(lum, cl, R + 4 * cell);
      const sc = 1 / nG;
      let band = Infinity; for (let s = sc + 1.5 / rho; s <= 0.9; s += 0.25 / rho) band = Math.min(band, circle(lum, cl, R - rho + s * rho));
      check('11. on the lamp the window is clear water\'s lamp and the trapped band is dark', clear > 20 && Math.abs(windowL - clear) <= 0.08 * clear && band <= 0.25 * windowL,
        `window ${windowL.toFixed(0)}, clear water ${clear.toFixed(0)}, band ${band.toFixed(0)}`);
    }

    // 18. On the lamp, in dye: the trapped ring carries the layer's light. Law 11's bubble again with the dye laid.
    // The number is the ring's green (this dye's pass channel) against what meniscusLamp says for the dye read
    // beside the bubble, at three places inside the trapped band and clear of both its ends (the outline's eight
    // samples along the radius smooth each end into its neighbour).
    // CONTROL: the same lab built with the dye's albedo at nought, so no light is scattered sideways and nothing
    // else changes: the dye beside the bubble must read the same and the ring must be today's black (0.0 on main
    // before 38h-16l).
    // A pigment's scatter follows from all three depths (38h-16n), so red and blue are read beside the bubble too.
    // They are read with the grade off (saturation 1): at the default 1.35 it pushes this dye's dark red from about
    // 10 levels to 3, which reads as 10 of depth for 7, and the scatter wanted would be a quarter too much.
    {
      const NO_SCATTER = {
        name: 'no-dye-scatter',
        setup(b) {
          b.onLoad({ filter: /src[\\/]lib[\\/]bubbleOptics\.ts$/ }, async (a) => {
            const { readFileSync } = await import('node:fs');
            const src = readFileSync(a.path, 'utf8');
            const line = 'export const DYE_ALBEDO = 0.16;';
            const found = src.split(line).length - 1;
            if (found !== 1) throw new Error(`bubbleoptics: the no-scatter control found ${found} of 1 "${line}" in lib/bubbleOptics.ts`);
            return { contents: src.replace(line, 'export const DYE_ALBEDO = 0;'), loader: 'ts' };
          });
        },
      };
      const inDye = { ...base, plain: true, settings: { lampGround: 1, saturationBoost: 1 } };
      const dyed = await run(inDye);
      const dark = await openLab({ plugins: [NO_SCATTER], tag: NO_SCATTER.name });
      let none;
      try { none = await runOn(dark.page)(inDye); } finally { await dark.close(); }
      const G = 1, out = R + 4 * cell;
      const cd = centreOf(dyed), cn = centreOf(none);
      const lampG = circle(chanOf(lamp.px, G), centreOf(lamp), out);
      const beside = circle(chanOf(dyed.px, G), cd, out), besideNone = circle(chanOf(none.px, G), cn, out);
      // The dye's optical depth over one gap in each channel, off the screen's curve, and the green a pigment of it scatters.
      const depths = [0, 1, 2].map((ch) => -2.2 * Math.log(Math.max(circle(chanOf(dyed.px, ch), cd, out), 0.5) / circle(chanOf(lamp.px, ch), centreOf(lamp), out)));
      const x = depths[G], sG = B.dyeScatter(depths)[G];
      const lumD = lumOf(dyed.px), lumN = lumOf(none.px), besideLum = circle(lumD, cd, out);
      let worst = 0, least = Infinity, blackest = 0;
      const rows = [];
      for (const s of [0.76, 0.8, 0.84]) {
        const rad = R - rho + s * rho;
        const got = circle(chanOf(dyed.px, G), cd, rad), want = lampG * Math.pow(B.meniscusLamp(s, nG, x, 1, 0, sG).layer, 1 / 2.2);
        worst = Math.max(worst, Math.abs(got / want - 1));
        least = Math.min(least, circle(lumD, cd, rad) / besideLum);
        blackest = Math.max(blackest, circle(lumN, cn, rad));
        rows.push(`s ${s} ${got.toFixed(1)} for ${want.toFixed(1)}`);
      }
      check('18. on the lamp, in dye, the trapped ring carries the layer\'s light as the CPU twin says; without the dye\'s scatter it is today\'s black ring',
        beside > 20 && beside < 0.8 * lampG && worst <= 0.25 && least >= 0.05 && Math.abs(besideNone - beside) <= 1 && blackest <= 0.5,
        `green of 255: ${rows.join(', ')} (worst ${(100 * worst).toFixed(0)}% off); the ring is ${least.toFixed(3)} of the dye beside it (dye ${beside.toFixed(0)} of the lamp's ${lampG.toFixed(0)}, depths ${depths.map((d) => d.toFixed(2)).join(', ')}); control: dye ${besideNone.toFixed(0)}, ring ${blackest.toFixed(2)}`);
    }
  } finally {
    await close();
  }

  // 12–14. Water-only byte-identical, oil's wider dark ring and lower pupil light, and CPU/WGSL agreement (PLAN 38h-18b).
  const WATER_ONLY = {
    name: 'water-only-bubble',
    setup(b) {
      b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]bubblesDrops\.ts$/ }, async (a) => {
        const { readFileSync } = await import('node:fs');
        const s = readFileSync(a.path, 'utf8');
        const line = 'bubbleOil = viewAt(liqAt).oil;';
        const found = s.split(line).length - 1;
        if (found !== 1) throw new Error(`bubbleoptics: water-only control found ${found} of 1 "${line}" in wgsl/plate/bubblesDrops.ts`);
        return { contents: s.replace(line, 'bubbleOil = 0.0;'), loader: 'ts' };
      });
    },
  };
  const OZ = 8, OC = 2.5, OS = 512, ON = 192;
  const OPER = OS * 1.5 * OZ, OR = (OC / ON) * OPER;
  const Orho = 0.5 * B.DISH_GAP_FIELD_UV * B.DISH_REST_GAP * OPER;
  const Oflat = Math.min(0.95, Math.max(0, 1 - Orho / OR));
  const Oball = Math.min(OR / Orho, 1);
  const Ospx = 1 / OPER;
  const shootMedium = (p, inOil) => p.evaluate(async ({ ON, OS, OZ, OC, inOil }) => {
    await lab.create(ON, ON);
    const s = {
      lampGround: 1, lampHotspot: 0, lampWarmth: 0, saturationBoost: 1,
      iridescence: 0.25, beads: 0, microDroplets: 0, ledPlatform: false, thinFilm: 0,
      oilTension: 0.9, oilBodies: 1,
    };
    const DT = 0.01399 * 0.2;
    const over = { thinGap: 1, dt: DT, oilTension: 0.9, oilBodies: 1 };
    if (inOil) lab.solver().addMix(0.5, 0.5, 0.2, { oil: 1 });
    lab.flush(DT); await lab.step(10, over, true);
    const u = (Math.floor(0.5 * ON) + 0.37) / ON, v = (Math.floor(0.5 * ON) + 0.61) / ON;
    lab.solver().setBubbles(new Float32Array([u, v, OC / ON, 1]), 1, new Float32Array([0, 0, 1.3, 0.5]));
    await lab.step(20, { ...over, bubbleClear: 1 });
    const mix = inOil ? await lab.chemistry('mix') : null;
    const rimMix = mix ? mix.data[(Math.floor((u + (OC + 3) / ON) * mix.n) + Math.floor(v * mix.n) * mix.n) * 4] : 0;
    const px = await lab.render(OS, { bubbleGlow: 0, bubbleTint: 0, ...s }, { zoom: OZ, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: 1 });
    return { px: Array.from(new Uint8ClampedArray(px)), u, v, rimMix };
  }, { ON, OS, OZ, OC, inOil });
  const shootBase = (p) => p.evaluate(async () => {
    const N = 192, SIZE = 512, ZOOM = 4, CELLS = 10;
    await lab.create(N, N);
    const look = lab.look('oil-and-water').settings;
    const DT = look.globalSpeed * 0.2;
    const over = { thinGap: 1, dt: DT };
    lab.dyeDisc(0.5, 0.5, 0.45, [0.9, 0.25, 0.35], 1.3);
    lab.flush(DT); await lab.step(10, over);
    const u = (Math.floor(0.5 * N) + 0.37) / N, v = (Math.floor(0.5 * N) + 0.61) / N;
    lab.solver().setBubbles(new Float32Array([u, v, CELLS / N, 1]), 1, new Float32Array([0, 0, 1.3, 0.5]));
    await lab.step(20, { ...over, bubbleClear: 1 });
    await lab.step(1, { ...over, bubbleClear: 0 });
    return Array.from(new Uint8ClampedArray(await lab.render(SIZE, { ...look, bubbleGlow: 0, bubbleTint: 0 }, { zoom: ZOOM, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: 0.51 })));
  });

  const lab2 = await openLab();
  let wBase, wShot, oShot;
  try {
    wBase = await shootBase(lab2.page);
    wShot = await shootMedium(lab2.page, false);
    oShot = await shootMedium(lab2.page, true);
  } finally {
    await lab2.close();
  }
  const ref = await openLab({ plugins: [WATER_ONLY], tag: WATER_ONLY.name });
  let refBase, refW, refO;
  try {
    if (ref.js === lab2.js) throw new Error('bubbleoptics: water-only control built the same bundle');
    refBase = await shootBase(ref.page);
    refW = await shootMedium(ref.page, false);
    refO = await shootMedium(ref.page, true);
  } finally {
    await ref.close();
  }
  let maxWaterDiff = 0;
  for (let i = 0; i < wBase.length; i++) maxWaterDiff = Math.max(maxWaterDiff, Math.abs(wBase[i] - refBase[i]));
  for (let i = 0; i < wShot.px.length; i++) maxWaterDiff = Math.max(maxWaterDiff, Math.abs(wShot.px[i] - refW.px[i]));
  check('12. a bubble wholly in water draws byte-identical to the water-only shader', maxWaterDiff === 0,
    `max channel diff ${maxWaterDiff} across dye and lamp grounds`);

  const rgbCircle = (px, u, v, rad) => {
    const cx = OS / 2 + (u - 0.5) * OPER, cy = OS / 2 - (v - 0.5) * OPER;
    const at = (x, y) => {
      const ix = Math.floor(x - 0.5), iy = Math.floor(y - 0.5), fx = x - 0.5 - ix, fy = y - 0.5 - iy;
      const ch = (c) => {
        const g = (i, j) => px[4 * (i + j * OS) + c];
        return (g(ix, iy) * (1 - fx) + g(ix + 1, iy) * fx) * (1 - fy) + (g(ix, iy + 1) * (1 - fx) + g(ix + 1, iy + 1) * fx) * fy;
      };
      return [ch(0), ch(1), ch(2)];
    };
    const out = [0, 0, 0];
    for (let k = 0; k < 192; k++) {
      const t = (k / 192) * Math.PI * 2;
      const c = at(cx + Math.cos(t) * rad, cy + Math.sin(t) * rad);
      out[0] += c[0] / 192; out[1] += c[1] / 192; out[2] += c[2] / 192;
    }
    return out;
  };
  const lumRgb = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  const darkWidth = (shot) => {
    const mid = lumRgb(rgbCircle(shot.px, shot.u, shot.v, 0.5 * Oflat * OR));
    let prev = null;
    for (let s = 0; s <= 1; s += 0.01) {
      const l = lumRgb(rgbCircle(shot.px, shot.u, shot.v, (Oflat + s * (1 - Oflat)) * OR)) / mid;
      if (l < 0.5) {
        const sh = prev ? prev.s + ((prev.l - 0.5) / (prev.l - l)) * 0.01 : 0;
        return 1 - sh;
      }
      prev = { s, l };
    }
    return 0;
  };
  const cpuHalfWidth = (n) => {
    const l0 = B.meniscusLight(0, n, 0, Oball).lamp;
    let lo = 0, hi = 1;
    // Half the window on the screen is 0.5^2.2 of its light: the shader puts
    // the lamp's share on the screen's curve since 38h-16j, and darkWidth
    // reads the screen.
    const half = Math.pow(0.5, 2.2);
    for (let k = 0; k < 50; k++) { const m = 0.5 * (lo + hi); if (B.meniscusLight(m, n, 0, Oball).lamp > half * l0) lo = m; else hi = m; }
    return 1 - 0.5 * (lo + hi);
  };
  const dwWater = darkWidth(wShot), dwOil = darkWidth(oShot), dwCtrlOil = darkWidth(refO);
  const predDwW = cpuHalfWidth(B.N_WATER_RGB[1]), predDwO = cpuHalfWidth(B.N_OIL_RGB[1]);
  const wider = dwOil / dwWater - 1, predWider = predDwO / predDwW - 1;
  const r25 = (Oflat + 0.25 * (1 - Oflat)) * OR;
  const pupW = lumRgb(rgbCircle(wShot.px, wShot.u, wShot.v, r25));
  const pupO = lumRgb(rgbCircle(oShot.px, oShot.u, oShot.v, r25));
  const pupDrop = 1 - pupO / pupW;
  const predPupDrop = 1 - Math.pow(B.meniscusLight(0.25, B.N_OIL_RGB[1], 0, Oball).lamp / B.meniscusLight(0.25, B.N_WATER_RGB[1], 0, Oball).lamp, 1 / 2.2);
  check('13. a bubble wholly in oil has a >=10% wider dark ring and lower pupil light, matching meniscusRay within 15%',
    oShot.rimMix > 0.99 && wider >= 0.10 && Math.abs(wider / predWider - 1) <= 0.15 && Math.abs(pupDrop / predPupDrop - 1) <= 0.15 && dwCtrlOil / dwWater - 1 < 0.02,
    `dark ring ${(100 * wider).toFixed(2)}% wider (predicts ${(100 * predWider).toFixed(2)}%, ctrl ${(100 * (dwCtrlOil / dwWater - 1)).toFixed(2)}%), s=0.25 light ${(100 * pupDrop).toFixed(1)}% lower (predicts ${(100 * predPupDrop).toFixed(1)}%), rim oil ${oShot.rimMix.toFixed(3)}`);

  const cpuSample = (rNorm, nRgb) => {
    const out = [0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const rk = Math.max(rNorm + (k - 1.5) * 0.25 * Ospx / (OC / ON), 0);
      if (rk >= 1) {
        for (let ch = 0; ch < 3; ch++) out[ch] += 255 * 0.25;
      } else {
        const sk = Math.min(Math.max((rk - Oflat) / (1 - Oflat), 0), 1);
        // meniscusLight's lamp is a share of the light; the screen shows it
        // on its curve (38h-16j).
        for (let ch = 0; ch < 3; ch++) out[ch] += 255 * Math.pow(B.meniscusLight(sk, nRgb[ch], 0, Oball).lamp, 1 / 2.2) * 0.25;
      }
    }
    return out;
  };
  // The picture is read round a circle with bilinear taps between pixel
  // centres (rgbCircle), so the CPU side is read the same way: each pixel
  // centre is drawn by cpuSample at its own radius and the circle
  // interpolates between them. While the lamp's share was shown as it was
  // the interpolation was nearly linear and a sample at the circle's radius
  // stood for it; on the screen's curve (38h-16j) the dark part of an oil
  // ring sits where the curve is steepest (about 1.2 levels at s = 0.5), and
  // interpolating across a pixel there moves a channel by up to a level, a
  // difference of reading, not of drawing.
  const cpuCircle = (u, v, rad, nRgb) => {
    const cx = OS / 2 + (u - 0.5) * OPER, cy = OS / 2 - (v - 0.5) * OPER;
    const memo = new Map();
    const pix = (i, j) => {
      const key = i + j * OS;
      if (!memo.has(key)) memo.set(key, cpuSample(Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / OR, nRgb));
      return memo.get(key);
    };
    const out = [0, 0, 0];
    for (let k = 0; k < 192; k++) {
      const t = (k / 192) * Math.PI * 2;
      const x = cx + Math.cos(t) * rad, y = cy + Math.sin(t) * rad;
      const ix = Math.floor(x - 0.5), iy = Math.floor(y - 0.5), fx = x - 0.5 - ix, fy = y - 0.5 - iy;
      const a = pix(ix, iy), b = pix(ix + 1, iy), c = pix(ix, iy + 1), d = pix(ix + 1, iy + 1);
      for (let ch = 0; ch < 3; ch++) out[ch] += ((a[ch] * (1 - fx) + b[ch] * fx) * (1 - fy) + (c[ch] * (1 - fx) + d[ch] * fx) * fy) / 192;
    }
    return out;
  };
  let worstW = 0, worstO = 0, worstCtrl = 0;
  for (const s of [0, 0.15, 0.20, 0.25, 0.50, 0.70]) {
    const rNorm = Oflat + s * (1 - Oflat);
    const gW = rgbCircle(wShot.px, wShot.u, wShot.v, rNorm * OR), cW = cpuCircle(wShot.u, wShot.v, rNorm * OR, B.N_WATER_RGB);
    const gO = rgbCircle(oShot.px, oShot.u, oShot.v, rNorm * OR), cO = cpuCircle(oShot.u, oShot.v, rNorm * OR, B.N_OIL_RGB);
    const gC = rgbCircle(refO.px, refO.u, refO.v, rNorm * OR);
    for (let ch = 0; ch < 3; ch++) {
      worstW = Math.max(worstW, Math.abs(gW[ch] - cW[ch]));
      worstO = Math.max(worstO, Math.abs(gO[ch] - cO[ch]));
      worstCtrl = Math.max(worstCtrl, Math.abs(gC[ch] - cO[ch]));
    }
  }
  check('14. CPU and WGSL agree within 1 level across water and oil menisci',
    worstW <= 1 && worstO <= 1 && worstCtrl > 40,
    `worst channel diff water ${worstW.toFixed(2)}, oil ${worstO.toFixed(2)} (≤ 1.0); water-only ctrl on oil ${worstCtrl.toFixed(1)} (> 40)`);

  // 20–22. Lab checks for milk haze (38h-16q), dark-field/dye-ground guide+mirror (38h-16r), and direct dye veil (38h-16s).
  {
    const dfOut = 'node_modules/.cache/bubbleoptics-df.mjs';
    await build({
      stdin: { contents: "export { RING_IN, RING_MID, RING_OUT, DARK_EXPOSURE } from './src/gpu/wgsl/plateDarkField.ts'; export { DISH_METRES } from './src/lib/turntable.ts';", resolveDir: '.', loader: 'ts' },
      bundle: true, format: 'esm', platform: 'node', outfile: dfOut, logLevel: 'warning',
    });
    const DF = await import(`../${dfOut}`);
    // The shader with another dye albedo. At nought it also has the veil's line cut out of the plate, so
    // the clear plate is compared with a shader that has no veil in it, not with the same one twice.
    const SCATTER_S = (albedo) => ({
      name: `dye-albedo-${albedo}-s`,
      setup(b) {
        const swap = (filter, line, to) => b.onLoad({ filter }, async (a) => {
          const src = readFileSync(a.path, 'utf8');
          if (src.split(line).length !== 2) throw new Error(`bubbleoptics: ${a.path} does not hold "${line}" once`);
          return { contents: src.replace(line, to), loader: 'ts' };
        });
        swap(/src[\\/]lib[\\/]bubbleOptics\.ts$/, 'export const DYE_ALBEDO = 0.16;', `export const DYE_ALBEDO = ${albedo};`);
        if (albedo === 0) swap(/src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]layer0\.ts$/, VEIL_LINE, '');
      },
    });
    const WHITE = 0.9;
    const QN = 192, QS = 512, QZ = 4, QC = 10, QP = QS * 1.5 * QZ, QR = (QC / QN) * QP;
    const Qrho = 0.5 * B.DISH_GAP_FIELD_UV * B.DISH_REST_GAP * QP;
    const gapMm = 2 * 0.5 * B.DISH_GAP_FIELD_UV * B.DISH_REST_GAP * DF.DISH_METRES * 1000;
    const chAt = (px, ch, x, y) => {
      const ix = Math.floor(x - 0.5), iy = Math.floor(y - 0.5), fx = x - 0.5 - ix, fy = y - 0.5 - iy;
      const g = (i, j) => px[4 * (i + j * QS) + ch];
      return (g(ix, iy) * (1 - fx) + g(ix + 1, iy) * fx) * (1 - fy) + (g(ix, iy + 1) * (1 - fx) + g(ix + 1, iy + 1) * fx) * fy;
    };
    const chCirc = (px, ch, u, v, rad) => {
      const cx = QS / 2 + (u - 0.5) * QP, cy = QS / 2 - (v - 0.5) * QP;
      let m = 0; for (let k = 0; k < 192; k++) { const t = (k / 192) * Math.PI * 2; m += chAt(px, ch, cx + Math.cos(t) * rad, cy + Math.sin(t) * rad) / 192; } return m;
    };
    const chMean = (px, ch, rad) => {
      let s = 0, n = 0;
      for (let y = 0; y < QS; y++) for (let x = 0; x < QS; x++) if (Math.hypot(x + 0.5 - QS / 2, y + 0.5 - QS / 2) <= rad) { s += px[4 * (x + y * QS) + ch]; n++; }
      return s / Math.max(n, 1);
    };
    const shootQrs = (pg, o) => pg.evaluate(async ({ QN, QS, QZ, QC, o }) => {
      await lab.create(QN, QN);
      const s = { lampGround: 1, darkField: 0, rheinberg: 0, beads: 0, microDroplets: 0, ledPlatform: false, lampHotspot: 0, lampWarmth: 0, saturationBoost: 1, iridescence: 0.25, ...o.settings };
      const DT = 0.01399 * 0.2, over = { thinGap: 1, dt: DT };
      if (o.milk) lab.addSpecies(0.5, 0.5, 0.45, o.milk, 'milk', false);
      if (o.amount > 0) lab.dyeDisc(0.5, 0.5, 0.45, o.absorb ?? [0.9, 0.25, 0.35], o.amount);
      lab.flush(DT); await lab.step(10, over);
      const u = (Math.floor(0.5 * QN) + 0.37) / QN, v = (Math.floor(0.5 * QN) + 0.61) / QN;
      if (o.bubbles !== 0) {
        lab.solver().setBubbles(new Float32Array([u, v, QC / QN, 1]), 1, new Float32Array([0, 0, 1.3, 0.5]));
        await lab.step(20, { ...over, bubbleClear: 1 }); await lab.step(1, { ...over, bubbleClear: 0 });
      }
      const p = await lab.render(QS, { bubbleGlow: 0, bubbleTint: 0, ...s }, { zoom: o.zoom ?? QZ, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: o.bubbles ?? 1 });
      return { px: Array.from(new Uint8ClampedArray(p)), u, v };
    }, { QN, QS, QZ, QC, o });

    const DEEP = { amount: 10, absorb: [1.2, 0.25, 0.35], bubbles: 0, zoom: 1 }, THIN = { ...DEEP, amount: 3 };
    const CLEAR = { amount: 0, bubbles: 0, zoom: 1 }, ONDYE = { amount: 1.3, settings: { lampGround: 0 } };
    const shootAll = async (opts, shots) => {
      const l = await openLab(opts);
      try { const out = []; for (const o of shots) out.push(await shootQrs(l.page, o)); return out; } finally { await l.close(); }
    };
    const scatterLab = (albedo, shots) => { const p = SCATTER_S(albedo); return shootAll({ plugins: [p], tag: p.name }, shots); };
    const [[milkS, thinMilkS, clearS, dyeBf, dyeDf, onDyeClrDf, clrDfLamp, deepS, thinS, clearPlateS], [deepNoS, thinNoS, clearNoS, onDyeNoS], [onDyeWhite]] = await Promise.all([
      shootAll({}, [
        { milk: 1, amount: 0 }, { milk: 0.02, amount: 0 }, { amount: 0 }, { amount: 1.3 },
        { amount: 1.3, settings: { darkField: 1 } }, { amount: 0, settings: { lampGround: 0, darkField: 1 } },
        { amount: 0, settings: { lampGround: 1, darkField: 1 } }, DEEP, THIN, CLEAR,
      ]),
      scatterLab(0, [DEEP, THIN, CLEAR, ONDYE]),
      scatterLab(WHITE, [ONDYE]),
    ]);

    const r80 = QR - Qrho + 0.8 * Qrho, r985 = QR - Qrho + 0.985 * Qrho;
    const gotQ = chCirc(milkS.px, 1, milkS.u, milkS.v, r80), clrQ = chCirc(clearS.px, 1, clearS.u, clearS.v, r80);
    const wantQ = 255 * Math.pow(B.layerLight(0, nG, 2 * gapMm), 1 / 2.2);
    const gotThinQ = chCirc(thinMilkS.px, 1, thinMilkS.u, thinMilkS.v, r80);
    const wantThinQ = 255 * Math.pow(B.layerLight(0, nG, 0.02 * 2 * gapMm), 1 / 2.2);
    check('20. milk haze lights the bubble\'s trapped ring matching layerLight(0, n, haze), thick and thin, clear stays black (38h-16q)',
      gotQ > 10 && Math.abs(gotQ / wantQ - 1) <= 0.05 && Math.abs(gotThinQ / wantThinQ - 1) <= 0.05 && clrQ <= 0.5,
      `milk s=0.80 G ${gotQ.toFixed(2)} for ${wantQ.toFixed(2)} (haze ${(2 * gapMm).toFixed(1)}), a fiftieth of it ${gotThinQ.toFixed(2)} for ${wantThinQ.toFixed(2)}, clear ${clrQ.toFixed(2)}`);

    // The dye's depth beside the bubble in each channel, and what a pigment of it scatters (38h-16n), at an albedo.
    const xOf = (ch) => -2.2 * Math.log(Math.max(chCirc(dyeBf.px, ch, dyeBf.u, dyeBf.v, QR + 4 * QP / QN) / 255, 1e-4));
    const xRgb = [0, 1, 2].map(xOf), xR = xRgb[1];
    const pigment = (albedo, d) => d.map((v) => Math.min(albedo * (d[0] + d[1] + d[2]) / 3, v));
    const dfScale = B.darkRingWhole(DF.RING_IN, DF.RING_MID, DF.RING_OUT, B.BUBBLE_BULB_FILL) * DF.DARK_EXPOSURE / B.LAMP_WHOLE;
    const gotRDf = chCirc(dyeDf.px, 1, dyeDf.u, dyeDf.v, r80);
    const wantRDf = 255 * Math.pow(Math.exp(-0.5 * 0.4 * xR) * B.layerLight(xR, nG, 0, pigment(B.DYE_ALBEDO, xRgb)[1]) * dfScale, 1 / 2.2);
    const mirOnDye = chCirc(onDyeClrDf.px, 1, onDyeClrDf.u, onDyeClrDf.v, r985);
    const mirLamp = chCirc(clrDfLamp.px, 1, clrDfLamp.u, clrDfLamp.v, r985);
    // The light the scatter adds to the ring on the dye ground, whole levels off (linear light), against layerLight written at the white albedo.
    const ringLin = (shot, ch) => Math.pow(chCirc(shot.px, ch, shot.u, shot.v, r80) / 255, 2.2);
    const whiteLayer = (x, n, scatter) => {
      const om = scatter / (x + 1 / B.GUIDE_GAPS);
      return B.LAMP_WHOLE * B.BUBBLE_NA ** 2 / (4 * n * n) * om / (1 - om * Math.sqrt(1 - 1 / (n * n))) * (1 - Math.exp(-x)) / x;
    };
    const onDyeAdd = [0, 1, 2].map((ch) => ({ got: ringLin(onDyeWhite, ch) - ringLin(onDyeNoS, ch), want: Math.exp(-0.5 * 0.4 * xRgb[ch]) * whiteLayer(xRgb[ch], B.N_WATER_RGB[ch], pigment(WHITE, xRgb)[ch]) }));
    check('21. dark-field stop keeps the guided ring lit; the dye-as-light ground carries the guided light and the wall mirror (38h-16r)',
      gotRDf > 5 && Math.abs(gotRDf / wantRDf - 1) <= 0.25 && mirOnDye > 40 && Math.abs(mirOnDye - mirLamp) <= 5
      && onDyeAdd.every(({ got, want }) => got > 0 && Math.abs(got / want - 1) <= 0.25),
      `darkField dye s=0.80 G ${gotRDf.toFixed(2)} for ${wantRDf.toFixed(2)}; mirror s=0.985 onDye ${mirOnDye.toFixed(1)} vs lamp ${mirLamp.toFixed(1)}; guided light on the dye ground, albedo ${WHITE}, RGB ${onDyeAdd.map(({ got, want }) => `${(got * 1e3).toFixed(2)} for ${(want * 1e3).toFixed(2)}`).join(', ')} thousandths of the lamp`);

    /*
      The veil's green follows from all three depths (38h-16n), and these plates are too deep to read red off: at 9.2
      of green the red is 44 and its byte is nought. So green is read off the picture and red and blue follow from the
      dye the lab laid, whose absorbances hold one ratio at any depth. The plate reads no channel under 1e-4 of the
      screen (layer0's floor at the veil), a depth of 20.3, so neither does the law here.
    */
    const FLOOR_X = -2.2 * Math.log(1e-4), depthsOf = (xg) => DEEP.absorb.map((a) => Math.min(xg * a / DEEP.absorb[1], FLOOR_X));
    const veilOf = (withS, without) => {
      const gWith = chMean(withS.px, 1, 120), gNo = chMean(without.px, 1, 120);
      const T = Math.pow(Math.max(gNo / 255, 1e-6), 2.2);
      return { gWith, gNo, got: gWith - gNo, want: 255 * (Math.pow(T + B.dyeVeil(-Math.log(T), nG, pigment(B.DYE_ALBEDO, depthsOf(-Math.log(T)))[1]), 1 / 2.2) - gNo / 255) };
    };
    const deepV = veilOf(deepS, deepNoS), thinV = veilOf(thinS, thinNoS), clearLit = chMean(clearNoS.px, 1, 120);
    let clearDiff = 0; for (let i = 0; i < clearPlateS.px.length; i++) clearDiff = Math.max(clearDiff, Math.abs(clearPlateS.px[i] - clearNoS.px[i]));
    check('22. direct dye veil lifts deep and thin dyed liquid to match dyeVeil while a lit clear plate stays byte-identical to one with no veil in its shader (38h-16s)',
      [deepV, thinV].every((v) => v.got > 0.1 && Math.abs(v.got / v.want - 1) <= 0.2) && clearLit > 200 && clearDiff === 0,
      `G deep ${deepV.gWith.toFixed(3)} vs no-scatter ${deepV.gNo.toFixed(3)} (delta ${deepV.got.toFixed(3)} for ${deepV.want.toFixed(3)}), thin ${thinV.gWith.toFixed(3)} vs ${thinV.gNo.toFixed(3)} (delta ${thinV.got.toFixed(3)} for ${thinV.want.toFixed(3)}); clear plate ${clearLit.toFixed(1)}, diff ${clearDiff}`);
  }
}

const bad = checks.filter((c) => !c.ok);
console.log(bad.length ? `bubbleoptics: ${bad.length} of ${checks.length} FAIL` : `bubbleoptics: ${checks.length}/${checks.length} ok`);
process.exit(bad.length ? 1 : 0);
