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
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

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
    contents: "export * from './src/lib/bubbleOptics.ts'; export { BUBBLE_OPTICS_WGSL } from './src/gpu/wgsl/bubbleOptics.ts'; export { CAUCHY_WATER, cauchy } from './src/lib/optics.ts'; export { DISH_GAP_FIELD_UV, DISH_REST_GAP } from './src/lib/turntable.ts';",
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
}

if (!LAW_ONLY) {
  const { openLab } = await import('./lab.mjs');
  console.log('The lab');
  const { page, close } = await openLab();
  try {
    const N = 192, SIZE = 512, ZOOM = 4, CELLS = 10;
    const run = (opts) => page.evaluate(async ({ N, SIZE, ZOOM, CELLS, opts }) => {
      await lab.create(N, N);
      const look = lab.look('oil-and-water').settings;
      // Line 11 draws on the defaults, whose lamp is the stage's full white; Oil & Water's lamp is dimmed for its dye light.
      const s = opts.plain ? { ...opts.settings } : { ...look, ...opts.settings };
      const DT = look.globalSpeed * 0.2;
      const over = { thinGap: 1, dt: DT };
      lab.dyeDisc(0.5, 0.5, opts.disc, [0.9, 0.25, 0.35], opts.amount);
      lab.flush(DT); await lab.step(10, over);
      const u = (Math.floor(0.5 * N) + 0.37) / N, v = (Math.floor(0.5 * N) + 0.61) / N;
      const lay = (r) => lab.solver().setBubbles(new Float32Array([u, v, r / N, 1]), 1, 0.25, new Float32Array([0, 0, 1.3, 0.5]));
      lay(CELLS * opts.lag);
      await lab.step(20, { ...over, bubbleClear: 1 });
      lay(CELLS);
      await lab.step(1, { ...over, bubbleClear: 0 });
      const p = await lab.render(SIZE, s, { zoom: ZOOM, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: opts.strength });
      return { px: Array.from(new Uint8ClampedArray(p)), u, v };
    }, { N, SIZE, ZOOM, CELLS, opts });
    const PER = SIZE * 1.5 * ZOOM, cell = PER / N, R = CELLS * cell;
    const rho = 0.5 * B.DISH_GAP_FIELD_UV * B.DISH_REST_GAP * PER;     // the real half gap at rest, px (wgsl/bubbleOptics.ts airHalfGap)
    const lumOf = (px) => (x, y) => {
      const x0 = Math.floor(x - 0.5), y0 = Math.floor(y - 0.5), fx = x - 0.5 - x0, fy = y - 0.5 - y0;
      const at = (i, j) => { const k = 4 * (i + j * SIZE); return 0.299 * px[k] + 0.587 * px[k + 1] + 0.114 * px[k + 2]; };
      return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
    };
    const centreOf = (r) => [SIZE / 2 + (r.u - 0.5) * PER, SIZE / 2 - (r.v - 0.5) * PER];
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
  } finally {
    await close();
  }
}

const bad = checks.filter((c) => !c.ok);
console.log(bad.length ? `bubbleoptics: ${bad.length} of ${checks.length} FAIL` : `bubbleoptics: ${checks.length}/${checks.length} ok`);
process.exit(bad.length ? 1 : 0);
