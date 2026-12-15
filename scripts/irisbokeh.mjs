#!/usr/bin/env node
/**
 * Under Light = Physical, a highlight out of focus is the iris's shape at its full light (PLAN 52-9c).
 *
 *   npm run irisbokeh                 (every line; red on main until 52-9c is built)
 *   npm run irisbokeh -- --owed=iris  (as checks.json runs it until then)
 *
 * The phenomenon. A lens draws a point off the plane in focus as the image of
 * its own aperture, scaled by the defocus: the light that left the point
 * through every part of the stop lands spread over that stop's shadow on the
 * sensor. A stop made of N straight blades is an N-sided polygon, so a
 * camera's out-of-focus highlights are hexagons on a six-bladed lens and
 * round only on a lens whose iris is round (or wide open). Nothing is lost
 * on the way: the polygon holds all of the point's light, so its level is
 * the point's light over its area, however far past the lamp the point was
 * (a clipped highlight blurs into a flat grey disc; light does not).
 *
 * Where it is. Every lens type carries its iris (`bladeCount` in
 * src/lib/lens.ts: IRIS_BLADES, 6, on the Standard 50 mm and the Classic
 * camera, 9 on the macro, 8 on the tilt-shift, 0 on the round ones), and
 * nothing reads it: the physical types' defocus gathers 48 taps of a round
 * disc (`DISC48` in src/gpu/wgsl/camera.ts), whatever the blades. The light
 * half is already right under Physical (the taps average light, `lightIn`),
 * and is held here so the shape's build keeps it.
 *
 * The measure. A defocused dot's picture is read in light from the camera's
 * own target (the lab's `readScene`, before the stock and the finish's curve,
 * as `npm run sensornoise` reads it). Its shape is read by the N-fold moment
 * of its light about its centroid, |Σ w r^N e^{iNθ}| / Σ w r^N: zero for
 * anything round, 0.24 for a filled hexagon (typed below by integrating one
 * on a fine grid; a filled octagon 0.17, a nonagon 0.14). Weighting by r^N
 * puts the reading on the outline, where a polygon and a disc differ; a
 * scatter of taps reads a little above zero (DISC48's 48 points read 0.05
 * at N = 6 as points, less once each is a dot's width). Pixels under 2% of
 * the picture's peak are left out, so the lamp's haze and the finish's floor
 * do not count. A blur, a soft edge or a ring of separate taps all read the
 * shape's moment low; only a polygon's outline reads it high.
 *
 *   0. the control: the measure reads a filled hexagon drawn on the slide in
 *      focus (17 px from its middle to a corner, the defocus below) at the
 *      hexagon's own moment, within 15%, and filled (over 0.85), and a disc
 *      drawn the same way under 0.03; if this fails the measure is wrong, not
 *      the item. (It is drawn at the lamp's white, a hundred times the
 *      defocused dot's level: the film keys out a slide under 0.18, so a
 *      control at the dot's own level cannot be drawn.)
 *   1. held: a lens whose iris is round (Petzval, `bladeCount` 0) draws its
 *      defocused dot round, the moment under 0.1
 *   2. held: the light is kept: the defocused dot's light, summed, is the
 *      in-focus dot's within 5% (a highlight blurs at its full light, not
 *      a clipped disc). The dot is the lamp's white (its peak 0.92 of the
 *      lamp in light): a slide passes no more than the lamp, so light past
 *      it is not tried here (found in review); a clamp at 1 would pass this
 *      line, and a highlight past the lamp wants a glint or a caustic as the
 *      source, a check still to write with 52-9c's HDR half.
 *   3. [iris] the Standard 50 mm (six blades) at zoom 4, 4 mm off the plane
 *      in focus (a 17 px circle of confusion, `npm run thinlens`'s law),
 *      draws the dot as a filled hexagon: its 6-fold moment within 25% of
 *      the drawn hexagon's (main: a round disc of taps, 0.049) and its fill
 *      over 0.7. The moment alone cannot tell a filled hexagon from its
 *      outline (both 0.24) and reads six corner taps at 0.97 (found in
 *      review): the fill and the upper bar shut those out. The fill is the
 *      share of an N-gon as far across as the picture reaches that is lit at
 *      half the picture's mean level or more.
 *
 * Owed while the defocused dot is round: its 6-fold moment under 0.12, half
 * a hexagon's. The PR that builds 52-9c takes "iris" out of --owed in
 * scripts/checks.json and never edits a line or a bar.
 */
import { openLab } from './lab.mjs';

const IDS = ['iris'];
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/* Absent is read from the picture, not the source: a build could draw the polygon some other way than the blade count. */
const absent = { iris: true };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const G = 768, HALF = 40, R = 17, FLOOR = 0.02;
/* The N-fold moment of a filled regular N-gon of circumradius R, integrated on a grid of a quarter pixel (the law the control reads). */
const polygonMoment = (N) => {
  let re = 0, im = 0, w = 0;
  for (let y = -R; y <= R; y += 0.25) for (let x = -R; x <= R; x += 0.25) {
    const r = Math.hypot(x, y), t = Math.atan2(y, x), seg = (2 * Math.PI) / N;
    const a = (((t % seg) + seg) % seg) - seg / 2;
    if (r > (R * Math.cos(Math.PI / N)) / Math.cos(a)) continue;
    const q = r ** N;
    re += q * Math.cos(N * t); im += q * Math.sin(N * t); w += q;
  }
  return Math.hypot(re, im) / w;
};
const HEX = polygonMoment(6);

/* name, the slide's shape, lens, focus (1 is 4 mm off the floor), light model. */
const SHOTS = [
  ['hex', 'hex', 'standard', 0], ['disc', 'disc', 'standard', 0],
  ['dotSharp', 'dot', 'standard', 0], ['dotStd', 'dot', 'standard', 1], ['dotRound', 'dot', 'petzval_swirl', 1],
];
const lab = await openLab();
let shots;
try {
  shots = await lab.page.evaluate(async ({ G, HALF, R, SHOTS }) => {
    await lab.create(128); lab.flush(); await lab.step(1);
    const slide = (shape) => {
      const c = new OffscreenCanvas(G, G), g = c.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, G, G); g.fillStyle = '#fff';
      const m = G / 2;
      if (shape === 'dot') g.fillRect(m - 2, m - 2, 3, 3);
      else if (shape === 'disc') { g.beginPath(); g.arc(m, m, R, 0, 2 * Math.PI); g.fill(); }
      else { g.beginPath(); for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; g.lineTo(m + R * Math.cos(a), m + R * Math.sin(a)); } g.closePath(); g.fill(); }
      return c;
    };
    const o = {};
    for (const [name, shape, lens, focus] of SHOTS) {
      await lab.render(G, { filmMix: 1, markMix: 0, lightModel: 1, camera: 1, aperture: 1, focus, refraction: 0, chromaticAberration: 0, stockGrain: 0, stockWeave: 0, stockGate: 0, bloom: 0 },
        { film: slide(shape), cameraLens: lens, cameraZoom: 4, chain: { sensor: false }, readScene: true });
      const sc = lab.scene();
      if (sc.n !== G) throw new Error(`irisbokeh: the scene came back ${sc.n} a side, not ${G}`);
      // The window round the middle, green in light, and the border ring's median as the black it sits on.
      const w = [];
      for (let y = G / 2 - HALF; y <= G / 2 + HALF; y++) for (let x = G / 2 - HALF; x <= G / 2 + HALF; x++) w.push(sc.rgba[(y * G + x) * 4 + 1]);
      o[name] = w;
    }
    return o;
  }, { G, HALF, R, SHOTS });
} finally { await lab.close(); }

const W = 2 * HALF + 1;
/* The window's light over its border's median, the centroid, the N-fold moment, the summed light. */
const read = (name, N = 6) => {
  const w = shots[name];
  if (!w || w.length !== W * W || w.some((v) => !Number.isFinite(v))) throw new Error(`${name}: ${w ? w.length : 0} values, not ${W * W} finite`);
  const ring = [];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (Math.max(Math.abs(x - HALF), Math.abs(y - HALF)) === HALF) ring.push(w[y * W + x]);
  const black = ring.sort((a, b) => a - b)[ring.length >> 1];
  const v = w.map((q) => Math.max(0, q - black));
  const peak = Math.max(...v);
  if (!(peak > 0)) throw new Error(`${name}: nothing lit in the window`);
  let sum = 0, mx = 0, my = 0;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const q = v[y * W + x]; sum += q; mx += q * x; my += q * y; }
  mx /= sum; my /= sum;
  let re = 0, im = 0, ws = 0, reach = 0, litSum = 0, lit = 0;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const q = v[y * W + x];
    if (q < FLOOR * peak) continue;
    const dx = x - mx, dy = y - my, r = Math.hypot(dx, dy), t = Math.atan2(dy, dx), k = q * r ** N;
    re += k * Math.cos(N * t); im += k * Math.sin(N * t); ws += k; reach = Math.max(reach, r); litSum += q; lit++;
  }
  /* Fill: the share of an N-gon as far across as the picture reaches that is lit at half its mean level or more (a filled polygon about 0.85, its outline or a few taps far less). */
  const half = 0.5 * (litSum / lit);
  let full = 0;
  for (const q of v) if (q >= half) full++;
  const fill = full / ((N / 2) * Math.sin((2 * Math.PI) / N) * reach * reach);
  return { sum, peak, black, moment: Math.hypot(re, im) / ws, reach, fill };
};
const f3 = (x) => x.toFixed(3);

const hex = read('hex'), disc = read('disc');
check('0. the control: the measure reads a filled hexagon drawn in focus at a hexagon\'s 6-fold moment within 15% and filled (over 0.85), and a disc drawn the same under 0.03',
  Math.abs(hex.moment / HEX - 1) <= 0.15 && hex.fill > 0.85 && disc.moment < 0.03,
  `hexagon ${f3(hex.moment)} (law ${f3(HEX)}), fill ${f3(hex.fill)}; disc ${f3(disc.moment)}`);

const round = read('dotRound');
check('1. held: a lens whose iris is round (Petzval, no blades) draws its defocused dot round, the 6-fold moment under 0.1',
  round.moment < 0.1 && round.reach > 5, `${f3(round.moment)}, reaching ${round.reach.toFixed(1)} px`);

const sharp = read('dotSharp'), std = read('dotStd');
check('2. held: the light is kept: the Standard\'s defocused dot sums to the in-focus dot\'s within 5% (a highlight at the lamp\'s white blurs at its full light)',
  Math.abs(std.sum / sharp.sum - 1) <= 0.05 && std.reach > 3 * Math.max(1, sharp.reach),
  `${f3(std.sum)} against ${f3(sharp.sum)} (${(100 * (std.sum / sharp.sum - 1)).toFixed(1)}%), reaching ${std.reach.toFixed(1)} px against ${sharp.reach.toFixed(1)} in focus; the in-focus dot's peak ${f3(sharp.peak)} of the lamp`);

absent.iris = std.moment < 0.12;
owedCheck('iris', '3. the Standard 50 mm (six blades) draws a dot 4 mm out of focus at zoom 4 as a filled hexagon: its 6-fold moment within 25% of the drawn hexagon\'s and its fill over 0.7',
  Math.abs(std.moment / hex.moment - 1) <= 0.25 && std.fill > 0.7,
  `${f3(std.moment)} against the hexagon's ${f3(hex.moment)} (bar ${f3(0.75 * hex.moment)} to ${f3(1.25 * hex.moment)}), fill ${f3(std.fill)}`);

const bad = checks.filter((c) => !c).length;
console.log(bad ? `\n${bad} of ${checks.length} FAILED` : `\nall ${checks.length} ok${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(bad ? 1 : 0);
