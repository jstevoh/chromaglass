#!/usr/bin/env node
/**
 * Under Light = Physical, the camera's noise is a sensor's: shot noise and a read floor, in light (PLAN 52-10).
 *
 *   npm run sensornoise                  (every line, as checks.json runs it since 52-10 landed, #1683)
 *   npm run sensornoise -- --owed=shot   (the shot lines owed: for a branch that takes the sensor out)
 *
 * The phenomenon. A camera counts photons. The count in a pixel is a
 * Poisson draw, so its variance equals its mean: in light, the noise's
 * variance grows in proportion to the signal (shot noise). On top of it the
 * electronics add a fixed read noise, the same at every level. So a sensor's
 * photon transfer curve (Janesick, Photon Transfer, SPIE 2007) is a line:
 * σ²(S) = S/g + σ_r², with g the gain in electrons per unit of light. All of
 * that happens before the tone curve: the curve bends the noise with the
 * signal afterwards (which is why a film's or a phone's shadows look as they
 * do), it does not set it.
 *
 * Where it is. The camera's grain (src/gpu/wgsl/camera.ts, `U.grain`, 0.6 on
 * every lens, src/lib/lens.ts) is a uniform hash laid on the display value,
 * weighted by a smoothstep of the display luma, under Light Physical too
 * (52-2 kept it there: "its size was set by eye"). Read back in light, its
 * variance is neither proportional to the light nor a floor: measured
 * 2026-12-13 on SwiftShader, from S 0.018 to 0.52 of the lamp's light it
 * grows as S^1.75, misses the best line through the levels by 112% at one
 * of them, and that line crosses below zero at black (b −6.9e−6 ± 2.1e−6:
 * no read floor).
 *
 * What is held, rendered by the lab's chain under Physical (the camera on,
 * Bloom, refraction, aperture and the stock off, the sensor's roll-off held
 * off) and read from the camera's own target as half floats (the lab's
 * `readScene`), so the noise is read in light as the camera hands it on,
 * before the stock and the finish's curve bend it (the first draft read the
 * finished 8 bits; the review found the curve would bend a noise laid right
 * in light, and rounding to 8 bits floors the variance near black): even
 * slides at LEVELS of grey, from the darkest the slide draws, each rendered at two times (the
 * noise is drawn fresh each frame), the noise's variance read as half the
 * variance of the two frames' difference over the middle of the frame (so
 * the picture and the lamp's fall-off cancel and only the noise is left):
 *
 *   0. the frames are the picture asked for: the levels' mean light rises
 *      with the slide's grey, and the two frames differ (always held)
 *   1. the control: the same fit on a made photon-transfer sensor, Poisson
 *      draws at the measured levels with as many pixels as the frame's
 *      middle, passes both lines below, and the displayed-value grain's law
 *      (main's, made the same way) fails the first: the measure can tell
 *      the two apart with this many pixels (always held)
 *   2. [shot] the noise is a photon transfer line: σ² against the mean light
 *      S fits σ² = a·S + b with a > 0, every level within FIT_TOL of the
 *      line, and a read floor b not below nothing (b ≥ −3.18·SE(b), its
 *      standard error from the fit's residuals and Student's t for three
 *      degrees of freedom, so a floor of zero is not failed by noise in the
 *      estimate)
 *   3. [shot] and on that line it is mostly shot noise where the light is:
 *      at the brightest slide a·S is at least three quarters of σ² (a noise
 *      of one size in light fits a line too, all floor; this tells them
 *      apart; read only on a line that holds, since a curve's chord can
 *      give any share)
 *   4. the black slide's controls: the camera lays fresh noise on the
 *      darkest grey in these settings (its own target, read in light,
 *      differs between the two moments in at least a fifth of the samples,
 *      so line 5 is not green because the sensor went quiet), that grey
 *      reads well above black through the same chain (the chain can show a
 *      level), and a made sensor with the first draft's fault (read noise
 *      signed, clamped at nothing, then the display curve, which lifted
 *      black to 26 of 255 in #1578) fails line 5's bar while today's held
 *      noise, made the same way, passes it. Since 19ak-65b (#1704) the noise
 *      is held by a smooth gate on the signal-to-noise ratio, so black is
 *      exactly black and there is no read noise at black to show; the made
 *      sensors are worked in Node from the shader's constants, not rendered
 *      (PLAN 52-10c owes a lab switch that takes the hold out)
 *   5. a black slide through camera, stock and finish, at two moments, stays
 *      within a level or two of black: mean at most 2 of 255, no channel of
 *      any pixel past 3 (PLAN 52-10's black-slide bar; measured mean 0.000
 *      and max 0 on the held sensor, so any noise or lift at black that
 *      reaches three levels turns it red)
 *
 * The rest of 52-10 (film stock as a response curve, temporal accumulation,
 * supersampling on the strongest tier) is its own item, 52-10b, with its own
 * check owed. Owed shot lines print as owed only while the measurement shows
 * the displayed-value grain's signature (σ² growing faster than S^1.4, the
 * line's intercept below zero); checks.json holds every line since 52-10
 * landed, and nothing here edits a line or a bar.
 */
import { openLab } from './lab.mjs';

const IDS = ['shot'];
/*
  From the darkest grey the slide draws whole to 200 (255 clips). The film
  keys out below about 0.18 of white: grey 24 comes back as no light and 56
  as 0.0003 of the lamp, where σ² is a thousandth of the top's and any read
  floor's estimate decides the line's fit there, so 72 is the darkest
  (about 0.02 of the lamp, the intercept still read from five levels).
*/
const LEVELS = [72, 96, 128, 160, 200];
/*
  b ≥ −T3·SE(b), T3 Student's t for three degrees of freedom (five levels
  less the line's two) at 97.5%: a sensor with no read floor at all reads
  an intercept below −2·SE about one time in fourteen, and the hash is fixed,
  so that would be a correct build red for good, not a flake (found in review).
*/
const T3 = 3.18;
const FIT_TOL = 0.2;
const G = 128;
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/*
  What the shot lines are owed for is read from the measurement, set below
  (found in review: an anchor on camera.ts's old line goes false when the
  line is only reformatted or its 0.04 named, and stays true when shot
  noise is added beside the old grain): main's signature, the displayed-
  value grain's, is σ² growing faster than S^1.4 with the best line's
  intercept below zero.
*/
const absent = { shot: true };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const lab = await openLab();
let shots;
try {
  shots = await lab.page.evaluate(async ([G, LEVELS]) => {
    await lab.create(128); lab.flush(); await lab.step(1);
    const grey = (v) => {
      const c = new OffscreenCanvas(G, G), g = c.getContext('2d');
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, G, G);
      return c;
    };
    const o = {};
    for (const v of LEVELS) for (const [k, t] of [['a', 0.137], ['b', 0.711]]) {
      await lab.render(G, { filmMix: 1, markMix: 0, lightModel: 1, camera: 1, aperture: 0, refraction: 0, chromaticAberration: 0, bloom: 0, stockGrain: 0, stockWeave: 0, stockGate: 0 },
        { film: grey(v), time: t, chain: { sensor: false }, readScene: true });
      const sc = lab.scene();
      if (sc.n !== G) throw new Error(`sensornoise: the scene came back ${sc.n} a side, not ${G}`);
      o[`${v}${k}`] = sc.rgba;
    }
    /*
      The black slide, as the app shows it: through the camera, the stock and
      the finish (the lab's whole chain, the sensor's roll-off left as the app
      has it), read as the finished 8 bits, at the same two times. And the
      darkest grey the slide draws whole, through the same chain, read as 8
      bits once and from the camera's own target at both times, for the
      controls below.
    */
    const settings = { filmMix: 1, markMix: 0, lightModel: 1, camera: 1, aperture: 0, refraction: 0, chromaticAberration: 0, bloom: 0, stockGrain: 0, stockWeave: 0, stockGate: 0 };
    for (const [k, t] of [['a', 0.137], ['b', 0.711]]) {
      o[`black${k}`] = Array.from(await lab.render(G, settings, { film: grey(0), time: t, chain: true }));
    }
    o.dim = Array.from(await lab.render(G, settings, { film: grey(LEVELS[0]), time: 0.137, chain: true }));
    for (const [k, t] of [['a', 0.137], ['b', 0.711]]) {
      await lab.render(G, settings, { film: grey(LEVELS[0]), time: t, chain: true, readScene: true });
      o[`nearScene${k}`] = lab.scene().rgba;
    }
    return o;
  }, [G, LEVELS]);
} finally { await lab.close(); }
const img = shots;

/* Mean light and noise variance (half the variance of two frames' difference), green channel, the middle half of the frame. */
const read = (a, b) => {
  let n = 0, s = 0, d = 0, dd = 0;
  for (let y = G / 4; y < (3 * G) / 4; y++) for (let x = G / 4; x < (3 * G) / 4; x++) {
    const k = (y * G + x) * 4 + 1, la = a[k], lb = b[k];
    n++; s += 0.5 * (la + lb); d += la - lb; dd += (la - lb) ** 2;
  }
  const md = d / n;
  return { S: s / n, v: 0.5 * (dd / n - md * md) };
};
const pts = LEVELS.map((v) => read(img[`${v}a`], img[`${v}b`]));
console.log(`  levels: ${pts.map((p, i) => `grey ${LEVELS[i]}: S ${p.S.toFixed(4)}, σ² ${p.v.toExponential(2)}`).join('; ')}`);

const rising = pts.every((p, i) => i === 0 || p.S > pts[i - 1].S * 1.05);
check('the frames are the picture asked for: the light rises with the slide\'s grey and the noise is drawn fresh each frame',
  rising && pts.every((p) => p.v > 0), `S ${pts.map((p) => p.S.toFixed(4)).join(' < ')}`);

/* Least squares σ² = a·S + b, with b's standard error from the residuals, and the worst level's miss. */
const fit = (pts) => {
  const n = pts.length, mS = pts.reduce((t, p) => t + p.S, 0) / n, mV = pts.reduce((t, p) => t + p.v, 0) / n;
  const sxx = pts.reduce((t, p) => t + (p.S - mS) ** 2, 0);
  const a = pts.reduce((t, p) => t + (p.S - mS) * (p.v - mV), 0) / sxx, b = mV - a * mS;
  const ssr = pts.reduce((t, p) => t + (p.v - (a * p.S + b)) ** 2, 0);
  const seB = Math.sqrt(ssr / Math.max(1, n - 2) * (1 / n + (mS * mS) / sxx));
  const worst = Math.max(...pts.map((p) => Math.abs(p.v / (a * p.S + b) - 1)));
  const slope = Math.log(pts[n - 1].v / pts[0].v) / Math.log(pts[n - 1].S / pts[0].S);
  const top = pts[n - 1];
  const floor = b >= -T3 * seB;
  return { a, b, seB, worst, slope, line: a > 0 && floor && worst <= FIT_TOL, shot: a > 0 && floor && worst <= FIT_TOL && (a * top.S) / top.v >= 0.75, topShare: (a * top.S) / top.v };
};
/*
  The control, made in node: a frame's middle (G/2 squared pixels) at each
  measured level, two frames, read by the same \`read\`. A photon-transfer
  sensor (Poisson in electrons, gain set so the brightest level holds 2000,
  and a read floor of 10 electrons, a phone's) against the grain main lays: a uniform
  hash of main's size on the display value, turned to light.
*/
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const made = (noisy) => pts.map((p) => {
  const frame = () => { const f = new Float64Array(G * G * 4); for (let q = 0; q < G * G; q++) f[q * 4 + 1] = noisy(p.S); return f; };
  return read(frame(), frame());
});
const gain = 2000 / pts[pts.length - 1].S;
const sensor = made((S) => (S * gain + Math.sqrt(S * gain + 100) * gauss()) / gain);
const disp = made((S) => { const D = Math.pow(S, 1 / 2.2), amp = 0.04 * 0.6 * (0.15 + 0.85 * Math.min(1, Math.max(0, (D - 0.02) / 0.48)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, (D - 0.02) / 0.48)))); return Math.pow(Math.max(0, D + (rnd() - 0.5) * amp), 2.2); });
const fs = fit(sensor), fd = fit(disp);
check('the control: a made photon-transfer sensor at these levels and this many pixels passes both lines below, and main\'s displayed-value grain, made the same way, fails the first',
  fs.line && fs.shot && !fd.line,
  `made sensor: worst level ${(fs.worst * 100).toFixed(1)}% off, b ${fs.b.toExponential(2)} ± ${fs.seB.toExponential(2)}, a·S ${(fs.topShare * 100).toFixed(0)}% at the top; made display grain: worst ${(fd.worst * 100).toFixed(1)}% off, S^${fd.slope.toFixed(2)}`);

const f = fit(pts);
absent.shot = f.slope > 1.4 && f.b < 0;
owedCheck('shot', `the noise is a photon transfer line in light, σ² = a·S + b, a > 0, every level within ${FIT_TOL * 100}% of it, b ≥ −${T3}·SE(b)`,
  f.line,
  `a ${f.a.toExponential(2)}, b ${f.b.toExponential(2)} ± ${f.seB.toExponential(2)}, worst level ${(f.worst * 100).toFixed(1)}% off; σ² grows as S^${f.slope.toFixed(2)} (shot noise alone is S^1)`);
owedCheck('shot', 'and on that line, where the light is it is shot noise: at the brightest slide a·S is at least three quarters of σ²',
  f.shot, `a·S ${(f.topShare * 100).toFixed(0)}% of σ² ${pts[pts.length - 1].v.toExponential(2)}${f.line ? '' : ' (no line to read it from)'}`);

/*
  The black slide (PLAN 52-10's review of #1578). Read noise is signed: a
  dark pixel's count is as often below the black level as above it. The
  first draft clamped it at nothing and handed it to the finish, whose
  x^(1/2.2) has an infinite slope at zero, so a few electrons of read noise
  came out as several levels and black was lifted (26 of 255 in the
  owner's thinlens look). Built right, the camera subtracts an optical-black
  pedestal and lays a linear toe under the curve, and a black slide stays
  within a level or two of black. Every channel of every pixel of both
  finished frames: the mean at most 2 of 255, no pixel past 3.

  Controls that the line reads something. Since 19ak-65b (#1704) the
  sensor holds its noise to three sigmas of the light where the light is
  dim, so at black it lays none, and a black frame with no noise in it is
  what the camera is meant to draw. A camera with its noise turned off
  would draw the same black, so the first control shows the noise is on in
  these same settings: the darkest grey the slide draws whole (the plate
  crushes a slide darker than that to nothing before the camera, so a
  grey 4 slide reads no light at all), read in light at the two moments,
  differs in at least a fifth of its samples, where a camera with no noise
  differs in none. And that the
  finished frame shows light where there is some: the darkest grey the
  slide draws whole, through the same chain, reads ten levels and more on
  average. And a made one that the bar is tight enough to see the fault:
  the first draft's black, read noise of 1.5 electrons at 6000 to the lamp
  (the camera's at its grain of 0.6) clamped at nothing and put through the
  finish's 1/2.2, fails it, where today's sensor, made the same way (the
  noise held by mu over three sigmas), passes it. Both made ones are worked
  here from the shader's constants, not rendered (PLAN 52-10c).
*/
{
  const levels = (a) => { let s = 0, m = 0, n = 0; const h = [0, 0, 0, 0, 0]; for (let q = 0; q < a.length; q += 4) for (let c = 0; c < 3; c++) { s += a[q + c]; m = Math.max(m, a[q + c]); h[Math.min(4, a[q + c])]++; n++; } return { mean: s / n, max: m, h }; };
  const ba = levels(img.blacka), bb = levels(img.blackb), dim = levels(img.dim);
  let moved = 0, all = 0;
  for (let q = 0; q < img.nearScenea.length; q += 4) for (let c = 0; c < 3; c++) { all++; if (img.nearScenea[q + c] !== img.nearSceneb[q + c]) moved++; }
  const n = 200000, e = 6000, rn = 1.5;
  let fs = 0, fm = 0, hs = 0, hm = 0;
  for (let q = 0; q < n; q++) {
    const readE = rn * gauss();
    const draft = Math.round(255 * Math.max(0, readE / e) ** (1 / 2.2));
    // Today's sensor at black: mu is nothing, so the noise is held to nothing.
    const mu = 0, held = Math.min(1, Math.max(0, mu / (3 * Math.sqrt(mu + rn * rn))));
    const kept = Math.round(255 * Math.max(0, (readE * held) / e) ** (1 / 2.2));
    fs += draft; fm = Math.max(fm, draft); hs += kept; hm = Math.max(hm, kept);
  }
  const bar = (m) => m.mean <= 2 && m.max <= 3;
  check('the controls: the camera lays fresh noise on the darkest grey in these settings, the darkest grey reads well above black through the same chain, and the first draft\'s clamped read noise, made, fails the black bar where today\'s held noise passes',
    moved >= all * 0.2 && dim.mean >= 10 && !bar({ mean: fs / n, max: fm }) && bar({ mean: hs / n, max: hm }),
    `${moved} of ${all} samples of grey ${LEVELS[0]} differ between the two moments (${(100 * moved / all).toFixed(1)}%); grey ${LEVELS[0]} reads ${dim.mean.toFixed(1)} levels; made draft mean ${(fs / n).toFixed(2)}, max ${fm}; made held mean ${(hs / n).toFixed(2)}, max ${hm}`);
  check('a black slide through the camera, the stock and the finish stays within a level or two of black: mean at most 2 of 255, no pixel past 3',
    bar(ba) && bar(bb),
    `mean ${ba.mean.toFixed(3)} and ${bb.mean.toFixed(3)}, max ${ba.max} and ${bb.max}; samples at levels 1, 2, 3, 4+: ${ba.h.slice(1).join(', ')} and ${bb.h.slice(1).join(', ')}`);
}

const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
