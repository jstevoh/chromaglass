#!/usr/bin/env node
/**
 * Under Light = Physical, the camera's noise is a sensor's: shot noise and a read floor, in light (PLAN 52-10).
 *
 *   npm run sensornoise                  (every line; red on main until 52-10's noise is built)
 *   npm run sensornoise -- --owed=shot   (as checks.json runs it until then)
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
 *
 * The rest of 52-10 (film stock as a response curve, temporal accumulation,
 * supersampling on the strongest tier) is its own item, 52-10b, with its own
 * check owed. The owed lines print as owed while the measurement shows main's
 * signature (σ² growing faster than S^1.4, the line's intercept below zero);
 * the PR that builds it takes "shot" out of --owed in scripts/checks.json and
 * never edits a line or a bar.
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

const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
