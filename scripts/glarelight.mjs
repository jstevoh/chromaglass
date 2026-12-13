#!/usr/bin/env node
/**
 * Under Light = Physical, every camera's glare is the lens's own on linear light (PLAN 52-2c).
 *
 *   npm run glarelight                     (every line; red on main until 52-2c is built)
 *   npm run glarelight -- --owed=classic   (as checks.json runs it until then)
 *
 * The phenomenon. A camera's veiling glare is light the lens and its barrel
 * scatter from where it should land to everywhere else: a fixed share of
 * every point's light spread over the glare spread function (ISO 9358; a
 * power law, Talvala et al. 2007). It is linear (twice the light, twice the
 * veil), it has no threshold (a dim point scatters the same share as a
 * bright one), and it moves light without making any (an even field comes
 * out of the lens as it went in). So a highlight at eight lamps throws a
 * veil eight times a lamp's, which reaches far past the highlight before it
 * falls under what the eye can see against the plate, and a highlight at
 * the lamp throws one no brighter than the plate round it: almost none.
 *
 * Where it is. 38q-1 and 38q-1b (#1504) made the physical camera types'
 * bloom that (a mip pyramid on linear light, weighted to the power law;
 * `npm run lenstypes` 6). The Classic camera (Lens Type 0, every look's
 * default) still blooms the old way, Light Classic or Physical: eight taps
 * at two radii, adding the light past a knee (0.268 of the lamp's light) on
 * top. Under Physical (52-2) that is wrong three ways: it makes light (an
 * even field over the knee brightens by a third), it has a threshold (light
 * under the knee does not spread at all), and its veil is one size whatever
 * the highlight. Under Light Classic it stays as it is: the looks were tuned
 * on it, and Light Classic keeps them bit for bit (52-2).
 *
 * What is held, rendered by the lab's own chain (the camera, then the stock
 * and the finish, the sensor's roll-off held off, as lenstypes 6 renders):
 * an even grey slide, and a darker square on a grey whose brightest pixel
 * stays under the old knee, at Bloom 0 and 1:
 *
 *   0. the control: the Standard camera's glare under Physical keeps the
 *      even field within 0.5% and spreads the dim slide (what 38q-1b built;
 *      if it fails, the measure is wrong, not the item)
 *   1. Light Classic keeps the Classic camera's old bloom: it adds over 20%
 *      to the even field (the looks' default picture, held)
 *   2. [classic] under Physical the Classic camera's bloom keeps the even
 *      field's light within 0.5%
 *   3. [classic] and has no threshold: on the dim slide it moves over 0.1%
 *      of the light, and keeps it within 0.5%
 *   4. [classic] and its veil is the lens's power law, not one blur: the light
 *      it moves off a white square on black reaches as far as Standard's
 *      does (the share of the moved light past 0.05 and past 0.12 of the
 *      frame from the square's edge, each within 25% of Standard's: two
 *      distances, so one wide blur tuned to one of them misses the other).
 *      The old eight taps stop at 0.032 of the frame.
 *
 * Owed lines print as owed while the Classic camera under Physical still
 * adds light to an even field past 1.2 of it, as the eight-tap knee does
 * (`U.lensMode < 0.5` in src/gpu/wgsl/camera.ts's bloom, 1.39 on main); the PR that builds 52-2c takes "classic" out of --owed in
 * scripts/checks.json and never edits a line or a bar.
 */
import { openLab } from './lab.mjs';

const IDS = ['classic'];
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
  What the Classic lines are owed for is read from the picture, not the
  source (found in review: a build could gate the old block or map Classic
  to a physical lensMode on the TypeScript side and leave the text). Absent
  while the Classic camera under Physical still adds light to an even field
  as the knee does (1.39 of it on main); set below, once it is measured.
*/
const absent = { classic: true };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const G = 160;
const lab = await openLab();
let shots;
try {
  shots = await lab.page.evaluate(async (G) => {
    const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    await lab.create(128); lab.flush(); await lab.step(1);
    const grey = (bg, fg) => {
      const c = new OffscreenCanvas(G, G), g = c.getContext('2d');
      g.fillStyle = `rgb(${bg},${bg},${bg})`; g.fillRect(0, 0, G, G);
      if (fg != null) { g.fillStyle = `rgb(${fg},${fg},${fg})`; g.fillRect(G * 0.35, G * 0.35, G * 0.3, G * 0.3); }
      return c;
    };
    const even = grey(200), dim = grey(110, 70), bright = grey(0, 255);
    const shot = async (film, cameraLens, bloom, lightModel) => b64(await lab.render(G, { filmMix: 1, markMix: 0, lightModel, camera: 1, aperture: 0, refraction: 0, chromaticAberration: 0, stockGrain: 0, stockWeave: 0, stockGate: 0, bloom }, { film, cameraLens, chain: { sensor: false } }));
    const o = {};
    for (const [id, lm] of [['classic', 1], ['standard', 1], ['classic', 0]]) for (const b of [0, 1]) {
      o[`even_${id}${lm}_${b}`] = await shot(even, id, b, lm);
      o[`dim_${id}${lm}_${b}`] = await shot(dim, id, b, lm);
      o[`bright_${id}${lm}_${b}`] = await shot(bright, id, b, lm);
    }
    return o;
  }, G);
} finally { await lab.close(); }
const img = Object.fromEntries(Object.entries(shots).map(([k, v]) => [k, new Uint8Array(Buffer.from(v, 'base64'))]));
if (process.env.GLARE_DEBUG) console.log(Object.entries(img).map(([k, v]) => `${k}:${v.length}`).join(" "));

const lin = (v) => Math.pow(Math.max(0, v) / 255, 2.2);
const sum = (im) => { let t = 0; for (let k = 0; k < im.length; k++) if (k % 4 !== 3) t += lin(im[k]); return t; };
const moved = (a, b) => { let t = 0; for (let k = 0; k < a.length; k++) if (k % 4 !== 3) t += Math.abs(lin(b[k]) - lin(a[k])); return t / sum(a); };
/* The share of the light a bloom moves that lands past `d` of the frame from the dim square's edge. */
const far = (a, b, d) => {
  let all = 0, out = 0;
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const u = (x + 0.5) / G, v = (y + 0.5) / G;
    const dx = Math.max(0.35 - u, u - 0.65, 0), dy = Math.max(0.35 - v, v - 0.65, 0);
    let m = 0;
    for (let c = 0; c < 3; c++) { const k = (y * G + x) * 4 + c; m += Math.abs(lin(b[k]) - lin(a[k])); }
    all += m;
    if (Math.hypot(dx, dy) > d) out += m;
  }
  return all > 0 ? out / all : 0;
};
const keep = (n) => sum(img[`${n}_1`]) / sum(img[`${n}_0`]);
const pct = (v) => `${(v * 100).toFixed(2)}%`;

const stdKeep = keep('even_standard1'), stdDim = keep('dim_standard1'), stdMoved = moved(img.dim_standard1_0, img.dim_standard1_1);
check('the control: the Standard camera\'s glare under Physical keeps an even field and the dim slide (each within 0.5%) and spreads the dim slide (over 0.1% moved)',
  Math.abs(stdKeep - 1) < 0.005 && Math.abs(stdDim - 1) < 0.005 && stdMoved > 0.001, `kept ${stdKeep.toFixed(4)} and ${stdDim.toFixed(4)}, moved ${pct(stdMoved)}`);
const oldKeep = keep('even_classic0');
check('Light Classic keeps the Classic camera\'s old bloom: the even field brightens by over 20% (the looks\' default, held)',
  oldKeep > 1.2, `${oldKeep.toFixed(4)} of the light`);
const cKeep = keep('even_classic1');
absent.classic = cKeep > 1.2;
owedCheck('classic', 'under Physical the Classic camera\'s bloom keeps the light of an even field, within 0.5% (glare moves light, it makes none)',
  Math.abs(cKeep - 1) < 0.005, `${cKeep.toFixed(4)} of the light (the old bloom adds the light past its knee)`);
const cMoved = moved(img.dim_classic1_0, img.dim_classic1_1), cDimKeep = keep('dim_classic1');
owedCheck('classic', 'and has no threshold: on a slide all under the old knee it moves over 0.1% of the light and keeps it within 0.5%',
  cMoved > 0.001 && Math.abs(cDimKeep - 1) < 0.005, `moved ${pct(cMoved)}, kept ${cDimKeep.toFixed(4)}`);
const REACH = [0.05, 0.12];
const cFar = REACH.map((d) => far(img.bright_classic1_0, img.bright_classic1_1, d)), sFar = REACH.map((d) => far(img.bright_standard1_0, img.bright_standard1_1, d));
owedCheck('classic', `and its veil is the lens's power law: of a white square on black, the share of the moved light past ${REACH.join(' and ')} of the frame from the square is Standard's within 25%`,
  sFar.every((v, i) => v > 0 && Math.abs(cFar[i] / v - 1) <= 0.25),
  REACH.map((d, i) => `past ${d}: Classic ${pct(cFar[i])}, Standard ${pct(sFar[i])}`).join('; ') + ' (eight taps reach 0.032 of the frame)');

const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
