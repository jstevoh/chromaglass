#!/usr/bin/env node
/**
 * Rock Depth: the rock shows in an evenly coloured liquid, and nothing in the
 * picture moves (PLAN 57-30f, src/lib/coverLean.ts).
 *
 * What was reported: the rock follows the song, and on most looks it cannot be
 * seen. A tip moves a heavy colour past a light one and does nothing at all to
 * a dish of one weight. What does show in any dish is the pool deepening on
 * the low side, since the top glass leans on it: more colour there, less on
 * the high side. The owner is made sick by a whole picture that moves with the
 * music, so this also holds that nothing does.
 *
 * The lean, by arithmetic:
 *   1. the glass levels in the time the liquid takes to run across under it:
 *      τ against Reynolds' equation for a tilting disc solved here on a grid,
 *      for water and for the looks' oil;
 *   2. a glass quite free comes to rest level with the room: its lean on the
 *      dish is the dish's own;
 *   3. thicker liquid trails: the lean after a fifth of a second goes as 1/ν;
 *   4. the low side is the side the solver's heavy liquid goes to;
 *   5. at 0 there is no lean at all, the dial only ever leans more, sixty
 *      frames a second and thirty lean alike, the glass stops where it
 *      touches, and a bad reading heals.
 *
 * The picture, by the real plate shader (`-- --node` leaves this half out):
 *   6. a level pool draws today's picture to the byte;
 *   7. tipped, every place's colour is deeper by just the pool's depth there
 *      (Beer's law), edges and all, along x, along y and on the slant: a drop
 *      moved by a single pixel would break it, and a picture shifted by one
 *      is the control that does;
 *   8. the picture is no darker as a whole: only its two sides change;
 *   9. a back dish turned a third of a turn deepens on the room's low side,
 *      not on its own; the control is that dish's lean left unturned;
 *  10. Physical light has it too.
 *
 *   npm run rockdepth          (a cloud session needs mesa-vulkan-drivers; about 40 s)
 *   npm run rockdepth -- --node
 *
 * How much each look leans over a whole song is `npm run rockbeat`'s, which has the song.
 */
import { readFileSync } from 'node:fs';
import { labStack, openNodeLab } from './nodelab.mjs';
import { LEAN_FLOOR, leanSeconds, rockDepth, stepLean } from '../src/lib/coverLean.ts';
import { DISH_GAP_METRES, DISH_METRES, thicknessViscosity } from '../src/lib/turntable.ts';
import { phaseTiltDrive } from '../src/gpu/fluid/phase.ts';

const NODE_ONLY = process.argv.includes('--node');
if (!NODE_ONLY) labStack();

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const G = 9.81, A = DISH_METRES / 2, H0 = DISH_GAP_METRES, DT = 1 / 60;
const glass = () => ({ x: 0, y: 0, vx: 0, vy: 0 });
/** The glass held at one tilt for `s` seconds, from level. */
const held = (tilt, dial, nu, s, dt = DT) => {
  const c = glass();
  for (let k = 0; k < Math.round(s / dt); k++) stepLean(c, tilt, 0, dial, nu, H0, dt);
  return c.leanX;
};

/*
  1. Reynolds' equation under a rigid disc turning about its middle, on a film
  that cannot leave at the rim: (1/r)(r P')' − P/r² = 12 μ ẇ r / (a h₀²), P the
  pressure's cosθ part, nought in the middle and flat at the rim. Solved as a
  tridiagonal system, and its torque set against the liquid's own weight on the
  lean: no closed form is used, so the 7/24 in the code is not checked by itself.
*/
function filmSeconds(nu, n = 4000) {
  const dr = A / n, mu = nu * 1000, K = 12 * mu / (A * H0 * H0);
  const lo = new Float64Array(n), di = new Float64Array(n), up = new Float64Array(n), f = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const r = (i + 0.5) * dr, w = i * dr / (r * dr * dr), e = (i + 1) * dr / (r * dr * dr);
    // The faces: none crosses the middle's (r = 0 there) and none the rim's (closed).
    lo[i] = w; up[i] = i < n - 1 ? e : 0; di[i] = -w - up[i] - 1 / (r * r); f[i] = K * r;
  }
  for (let i = 1; i < n; i++) { const m = lo[i] / di[i - 1]; di[i] -= m * up[i - 1]; f[i] -= m * f[i - 1]; }
  const P = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) P[i] = (f[i] - (i < n - 1 ? up[i] * P[i + 1] : 0)) / di[i];
  let drag = 0, weight = 0;
  for (let i = 0; i < n; i++) { const r = (i + 0.5) * dr; drag += Math.PI * -P[i] * r * r * dr; weight += Math.PI * 1000 * G * (H0 * r / A) * r * r * dr; }
  return drag / weight;
}
{
  const rows = [['water', 1e-6], ['the looks\' oil', thicknessViscosity(0.45)]].map(([n, nu]) => {
    // Read off the glass itself: how long until it has done all but 1/e of a small lean.
    const c = glass(), dt = 1e-3, end = 0.004 * A / H0;
    let t = 0;
    while ((c.leanX ?? 0) < end * (1 - Math.exp(-1)) && t < 100) { stepLean(c, 0.004, 0, 0.5, nu, H0, dt); t += dt; }
    return { n, t, want: filmSeconds(nu), code: leanSeconds(nu, H0) };
  });
  check('1. the glass levels as fast as the liquid can run across under it, by Reynolds\' equation (within 1%)',
    rows.every((r) => Math.abs(r.t / r.want - 1) < 0.01 && Math.abs(r.code / r.want - 1) < 0.01), rows.map((r) => `${r.n} ${r.t.toFixed(2)} s for ${r.want.toFixed(2)}`).join(', '));
}
{
  const s = 0.01, rise = held(s, 0.5, 1e-6, 20) * H0 / A;
  check('2. a glass quite free comes to rest level with the room', Math.abs(rise / s - 1) < 1e-3, `on a dish tipped ${s}, ${rise.toFixed(5)} against it`);
  const thin = held(s, 0.5, 5e-6, 0.2), thick = held(s, 0.5, 50e-6, 0.2);
  check('3. ten times as thick, a tenth of the way there (within 5%)', Math.abs(thin / thick / 10 - 1) < 0.05 && thick > 0, `after 0.2 s ${thin.toFixed(4)} and ${thick.toFixed(4)}`);
}
{
  const signs = [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]].map(([rockX, rockY]) => {
    const out = new Float64Array(6), c = glass();
    phaseTiltDrive({ rockX, rockY, magnetSeconds: DT }, true, H0 * H0, 1, false, out);
    stepLean(c, rockX, rockY, 0.3, 1e-6, H0, DT);
    return [out[2], out[3], c.leanX, c.leanY].map(Math.sign);
  });
  check('4. the pool deepens on the side the solver\'s heavy liquid goes to', signs.every(([a, b, x, y]) => a === x && b === y && (a !== 0 || b !== 0)), signs.map((s) => s.join(' ')).join('; '));
}
{
  // A hand rocking the dish on every beat at 124, turning its axis: the largest lean of each dial, at two frame rates.
  const rocked = (dial, nu, dt) => {
    const c = glass(); let top = 0, sum = 0, n = 0;
    for (let t = 0; t < 24; t += dt) {
      const s = 0.06 * Math.sin(Math.PI * t * 124 / 60), a = 0.4 * t;
      stepLean(c, s * Math.cos(a), s * Math.sin(a), dial, nu, H0, dt);
      const w = Math.hypot(c.leanX, c.leanY); top = Math.max(top, w); sum += w; n++;
    }
    return { top, mean: sum / n };
  };
  const dials = [0, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], oil = thicknessViscosity(0.45);
  const line = dials.map((d) => rocked(d, oil, DT).mean);
  const c = glass(); c.leanX = 0.4; c.leanY = -0.2; stepLean(c, 0.1, 0.1, rockDepth(0), oil, H0, DT);
  check('5. at 0 there is no lean, and every step of the dial leans it more', line[0] === 0 && c.leanX === 0 && c.leanY === 0 && line.every((v, i) => i === 0 || v > line[i - 1]), line.map((v) => v.toFixed(4)).join(' '));
  const rates = [[0.7, oil], [0.15, thicknessViscosity(0.2)]].map(([d, nu]) => rocked(d, nu, 1 / 60).mean / rocked(d, nu, 1 / 30).mean);
  check('5b. thirty frames a second lean it as sixty do (within 3%)', rates.every((r) => Math.abs(r - 1) < 0.03), rates.map((r) => r.toFixed(3)).join(' '));
  const hard = held(0.9, 1, 1e-6, 5);
  const sick = glass(); stepLean(sick, NaN, 0.1, 0.7, oil, H0, DT); sick.leanX = NaN; for (let k = 0; k < 60; k++) stepLean(sick, 0.05, 0, 0.7, oil, H0, DT);
  check('5c. the glass stops where it touches, and a bad reading heals', Math.abs(hard - (1 - LEAN_FLOOR)) < 1e-9 && sick.leanX > 0 && Number.isFinite(sick.leanY) && rockDepth(NaN) === 0, `${hard.toFixed(3)} at a thrown dish; ${sick.leanX.toFixed(3)} a second after a NaN`);
}
{
  const step = readFileSync('src/engine/frame/stepDish.ts', 'utf8'), draw = readFileSync('src/engine/frame/present.ts', 'utf8');
  check('5d. the frame loop leans the glass by the solver\'s own tilt and hands the lean to the plate',
    /stepLean\(cover, plateSin\(tiltX, rockX\), plateSin\(tiltY, rockY\), rockDepth\(currentSettings\.rockDepth\)/.test(step) && /leanX: \w+(\.\w+)*\.leanX/.test(draw) && /leanY: \w+(\.\w+)*\.leanY/.test(draw));
}

if (!NODE_ONLY) {
  const SIZE = 240, W = 0.4;
  // Every light and lens that is not the dye's own is out, as in `npm run layerdepth`: what is left is Beer's law over a white lamp.
  const PLAIN = {
    granulation: 0, edgeRelief: 0, gooey: 0, postBlur: 0, cells: 0, lacing: 0, microDroplets: 0, beads: 0, dishVignette: 0, filmGain: 1, filmLevel: 0,
    lampWarmth: 0, vignette: 0, saturationBoost: 1, crispEdges: 0, glossiness: 0, boundaryContrast: 0, projectorFocus: 0.5, thickOptics: 1,
    lampHotspot: 0, secondLamp: 0, markMix: 0, layerCount: 1, lampGround: 1, lightModel: 0,
  };
  const { lab, close } = await openNodeLab();
  const draw = async (over = {}, cam = {}) => Uint8Array.from(new Uint8Array(await lab.render(SIZE, { ...PLAIN, ...over }, cam)));
  await lab.create(256, 192);
  lab.flush();
  const bare = await draw(), bareTwo = await draw({ layerCount: 2 }, { backPlate: true });
  // A pool with eleven drops in it, so that there is an edge everywhere for a shift to be seen at.
  await lab.create(256, 192);
  lab.dyeDisc(0.5, 0.5, 1, [0.5, 0.5, 0.5], 0.5);
  for (let k = 0; k < 11; k++) lab.dyeDisc(0.5 + 0.27 * Math.cos(k * 2.4) * Math.sqrt((k + 0.5) / 11), 0.5 + 0.27 * Math.sin(k * 2.4) * Math.sqrt((k + 0.5) / 11), 0.03, [0.5, 0.5, 0.5], 0.7);
  lab.flush();
  const level = await draw(), again = await draw({ rockDepth: 1 }, { leanX: 0, leanY: 0 });

  /** The plate's own place under a pixel, −1 to 1 across the dish: one plate is a frame and a half wide. */
  const at = (k) => [((k % SIZE) + 0.5) / SIZE * 2 - 1, 1 - (Math.floor(k / SIZE) + 0.5) / SIZE * 2].map((v) => v / 1.5);
  const depthOf = (img, white, k, c) => -Math.log(Math.max(img[4 * k + c], 1) / white[4 * k + c]);
  /*
    How far each pixel's colour is from the level one's times the pool's depth
    there, in the picture's own steps of 1/255: the worst pixel's, and how many
    in a thousand are more than a step and a half out. A step is what the
    8-bit picture itself cannot say.
  */
  const beer = (img, from, white, wx, wy) => {
    let worst = 0, out = 0; const n = SIZE * SIZE;
    for (let k = 0; k < n; k++) {
      const [x, y] = at(k), want = white[4 * k + 1] * Math.exp(-depthOf(from, white, k, 1) * (1 + wx * x + wy * y));
      const e = Math.abs(img[4 * k + 1] - want);
      worst = Math.max(worst, e); if (e > 1.5) out++;
    }
    return { worst, out: 1000 * out / n };
  };
  const says = (b) => `worst ${b.worst.toFixed(1)}, ${b.out.toFixed(1)} in 1,000`;
  check('6. a level pool draws today\'s picture to the byte', level.every((v, i) => v === again[i]) && level.some((v, i) => i % 4 === 1 && v < 60) && level.some((v, i) => i % 4 === 1 && v > 90));

  const tips = [['x', W, 0], ['−x', -W, 0], ['y', 0, W], ['the slant', 0.3, -0.3]];
  const drawn = [];
  for (const [, x, y] of tips) drawn.push(await draw({}, { leanX: x, leanY: y }));
  const fits = tips.map(([, x, y], i) => beer(drawn[i], level, bare, x, y));
  check('7. every place\'s colour deepens by just the pool\'s depth there, drops\' edges and all (worst 3 steps of 255, 1 in 100 over 1.5)',
    fits.every((f) => f.worst < 3 && f.out < 10), tips.map(([n], i) => `${n}: ${says(fits[i])}`).join('; '));
  const moved = drawn[0].map((v, i) => (i >= 4 ? drawn[0][i - 4] : v));
  const shifted = beer(moved, level, bare, W, 0), flat = beer(level, level, bare, W, 0);
  check('7c. controls: the same picture one pixel over is seen, and a pool that did not deepen', shifted.worst > 9 && shifted.out > 20 && flat.out > 500, `one pixel over: ${says(shifted)}; level: ${says(flat)}`);

  const mean = (img, a, b) => { let s = 0, n = 0; for (let k = 0; k < SIZE * SIZE; k++) if (k % SIZE >= a * SIZE && k % SIZE < b * SIZE) { s += (img[4 * k + 1] / 255) ** 2.2; n++; } return s / n; };
  const side = (img, a, b) => mean(img, a, b) / mean(level, a, b) - 1;
  const all = side(drawn[0], 0, 1), left = side(drawn[0], 0, 0.25), right = side(drawn[0], 0.75, 1);
  check('8. the sides change by a fifth or more of their light and the whole by under a twentieth', left > 0.2 && right < -0.2 && Math.abs(all) < 0.05,
    `left ${(100 * left).toFixed(0)}%, right ${(100 * right).toFixed(0)}%, all ${(100 * all).toFixed(1)}%`);

  // The back dish is the same plate again, turned: both are over one pool of light, so an even dish turned any way must deepen as one does.
  await lab.create(256, 192);
  lab.dyeDisc(0.5, 0.5, 1, [0.5, 0.5, 0.5], 0.5);
  lab.flush();
  const two = { layerCount: 2 }, turned = { backPlate: true, backRotation: 2 };
  const twoLevel = await draw(two, turned), twoTipped = await draw(two, { ...turned, leanX: W });
  const both = beer(twoTipped, twoLevel, bareTwo, W, 0);
  // What it would be with the back dish's lean left in its own frame: half the colour deepening a third of a turn round.
  const wrong = beer(twoTipped, twoLevel, bareTwo, W * (1 + Math.cos(2)) / 2, W * Math.sin(2) / 2);
  check('9. a back dish turned a third of the way round deepens on the room\'s low side with the front one', both.worst < 3 && wrong.out > 200, `${says(both)}; control, unturned: ${says(wrong)}`);

  const physLevel = await draw({ lightModel: 1 }), physTipped = await draw({ lightModel: 1 }, { leanX: W });
  const pl = mean(physTipped, 0, 0.25) / mean(physLevel, 0, 0.25) - 1, pr = mean(physTipped, 0.75, 1) / mean(physLevel, 0.75, 1) - 1;
  check('10. Physical light deepens on the low side too', pl > 0.1 && pr < -0.1, `left ${(100 * pl).toFixed(0)}%, right ${(100 * pr).toFixed(0)}%`);
  close();
}

console.log(failed ? `\nrockdepth: ${failed} FAILED` : '\nrockdepth: all ok');
process.exit(failed ? 1 : 0);
