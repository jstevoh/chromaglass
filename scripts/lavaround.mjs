#!/usr/bin/env node
/**
 * Lava Lamp's wax holds round, and the lamp keeps all of it (PLAN 27f-9q).
 *
 *   npm run lavaround
 *
 * Reported: the wax would not hold round blobs; it hung in stalks and sheets.
 * In the gap of a Hele-Shaw cell a blob's weight and its surface tension are
 * both resisted by the same drag, so its shape is set by their ratio, the
 * Bond number, and the gap drops out of it. PLAN 38r took the gap from 6 mm
 * to 2 mm and scaled the oil's tension by h² but not the standing plate's
 * weight, so in the lamp every blob was nine times as heavy against its own
 * skin as the tension had been set for. SEALED_TENSION (constants.ts) gives
 * the oil in a sealed bottle four of those nine back (why not all nine is
 * written there).
 *
 * The first try at that, four times the tension, rounded the wax and lost a
 * fifth of it in two minutes, by two ways out, both closed with it:
 *   - the open rim's lip (carry.ts lipHolds) let oil over the rim with the
 *     water wherever the dish's pressure stood above the trough's; a sealed
 *     bottle has no trough, and now no oil crosses it;
 *   - the Cahn–Hilliard update's runaway guard (oil.ts mixUpdate) cut every
 *     cell to 1.25, and wax pressed against the wall packs to about 1.8
 *     before the oil's packing shares it back: each step destroyed it.
 *
 * Measured on the GPU solver alone (scripts/lab.mjs) at 256², on the look's
 * own settings and its wax laid as the app lays it (`npm run lavawax`), for
 * two minutes at the app's own step (dt 0.00133, a step each 1/30 s: what the
 * Mac's app ran when the stalks were measured, and twice the force a step of
 * the 1/60 s the lab's other lamp checks use, so the cap is held where it is
 * hardest), the oil read every five seconds:
 *   1. the lamp keeps its oil: Σc over the disc within 0.1% of the laid wax
 *      at every reading;
 *   2. a meter that sees a leak: with the lip open again (the sealed line
 *      taken out of lipHolds) the disc has lost 2% or more by the end;
 *   3. and one that sees oil destroyed: with the guard back at -0.25..1.25,
 *      Σc over the whole grid has fallen 0.3% or more by the end;
 *   4. the wax holds round: the bodies' roundness, 4πA/P² of each body over
 *      half oil weighted by its area (a disc reads 1, a stalk three times as
 *      long as wide about 0.6), averaged over the readings from 20 s, is
 *      0.72 or more, and 0.12 or more above the same lamp at the tension it
 *      had (SEALED_TENSION 1, SEALED_CELLS at OIL_CELLS' half a cell).
 *   5. lines 1 to 4 on the four small bodies they were set on (lavaSmallLay.mjs), and here the look's own lay, 2.7
 *      times the wax (PLAN 59-37): it keeps its oil by line 1's bar and is rounder than at the old tension by line 4's.
 * The lamp's cycle, which this must not change, is `npm run lavacycle`.
 *
 * The bottle (PLAN 59-37b, src/gpu/fluid/bottle.ts). Filmed in the Mac app the wax had toothed edges and shed crumbs,
 * and lines 1 to 5 could not have said so: they ask a 256² plate, and the app's is 512². The sealed plate clipped
 * its pull to SEALED_CELLS a step in every cell, the clip is in cells and the pull grows with the grid, so the finer
 * plate got the smaller share of its own tension and the wax's edge was drawn by the clip (roundness 0.43 at 512²
 * against 0.63 at 256² on the four small bodies, 0.25 against 0.36 on the look's own lay). A plate stood on edge
 * now takes the open gap's pull, laid at the faces unclipped, and three things came with that, each measured and
 * each with its control here:
 *   6. the rim is glass: the gap's solve gives the cells past a bottle's rim BOTTLE_RIM of their mobility. With it
 *      back at 1 the solve pumps wax into the rim, and the disc has lost 2% or more by the end;
 *   7. at the app's grid, 512², stepped each 1/60 s as its films are, the look's own lay keeps its oil by line 1's
 *      bar for twenty seconds and its bodies, from 10 s, are 0.2 or more rounder than with the bottle taken out
 *      (BOTTLE_UPRIGHT out of any plate's reach: the cells' clip back, which is the lamp as it was filmed);
 *   8. a step carries so much: at 512² stepped each 1/30 s the lamp's own tension is near eight times what the faces
 *      hold (BOTTLE_S_MOST, and half of it at a step twice as long), so the bottle draws as much as they do hold
 *      and keeps its oil by line 1's bar; with the cap taken off the same lamp has lost a fifth or more of its wax
 *      in those twenty seconds.
 * The tension line's control was SEALED_TENSION 1 and SEALED_CELLS at half a cell; a bottle's cap is OIL_CELLS at
 * the faces and reads no SEALED_CELLS, so the control is the tension alone now.
 *
 * The dial. Lines 1 to 8 are the solver's, and they are asked at Oil Tension 1, the dial's top, whatever the look
 * holds. They were set there, and it is where each fault shows: filmed in the Mac app on the bottle, the lamp at 1
 * joined into one stiff body nine seconds in and never parted again, the owner picked the film where blobs neck,
 * let go and rejoin (2026-12-24), and the look went to a softer wax. With the look's 0.12 read here the rim, the
 * lip, the guard and the cap had next to nothing to hold back (each control lost 0.00% to 1.57%) and the lines that
 * need a fault to see were red for want of one. What the look itself is asked is line 9:
 *   9. as it is played, on its own Oil Tension and its own lay, at the app's grid and sixty steps a second for a
 *      minute, it keeps its oil by line 1's bar, and its wax lets go: read each second from 20 s, at a fifth or
 *      more of the readings a blob is free of the main body, where at the dial's top one is free at under a
 *      twentieth. A blob is a body holding six thousandths of the wax or more. That size is from the app's film
 *      of the look at 0.18: the smallest drop there that reads as a blob and not a crumb is 138 pixels across
 *      in a frame 2560 wide, 6.5 thousandths of the wax, and the crumbs beside it are 1.2. A count of bodies
 *      alone would pass on crumbs, which the soft wax throws (seven to nine at once in that film). The first
 *      bar here was a fiftieth of the wax at half the readings, a guess, and read 1 of 9: over the whole plate
 *      the lamp is one body with blobs coming off it and going back, and what the film shows as two to five
 *      columns are joined below the picture. The readings are a second apart because a blob is free for under
 *      a second at a time in the film, and the other lines' five seconds would miss most. The grid is the
 *      app's because the dial is not a grid's: 0.18 at 512 and sixty is a pull of 53 a step, at this file's
 *      256 and thirty it is 13, another wax. No song plays here, and the film had one. Read on an M4's Metal
 *      (2026-12-24, twice, alike to the digit): a blob free at 21 of the 41 readings, in four spells (26 to 30 s
 *      a drop of 8 thousandths, 33 to 34 s one of 163 to 171, 36 to 45 s one of 137 and then one of 13 to 14,
 *      57 to 60 s one of 133 to 141), and at none of them at the dial's top, where from 6 s on there is no
 *      second body of any size. The size carries the count more than the fifth does: 22 readings at 5
 *      thousandths, 16 at 10, 8 at 20.
 *
 * Whole cells only count as a body from twenty cells of oil; a body's
 * perimeter is |∇c| summed over it and three cells round it, so a soft edge
 * and a hard one of the same shape read alike. On the Mac's `show` part
 * (Metal); on SwiftShader too slow to run.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';
import { SMALL_LAY } from './lavaSmallLay.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 256, SECONDS = 120, EVERY = 5, FROM = 20;
// The app's own plate, and how long lines 7 and 8 watch it: the teeth were there by ten seconds and the dust by five.
const APP_N = 512, APP_SECONDS = 20, APP_FROM = 10, PLAYED_SECONDS = 60, PLAYED_EVERY = 1, PART = 0.006;
// Replace lines of one source file in a lab's bundle, failing loudly unless each is there exactly once.
const swap = (name, file, pairs) => ({
  name,
  setup(b) {
    b.onLoad({ filter: file }, (a) => {
      let s = readFileSync(a.path, 'utf8');
      for (const [from, to] of pairs) {
        const found = s.split(from).length - 1;
        if (found !== 1) throw new Error(`lavaround: the ${name} control found ${found} of 1 of its line in ${a.path}`);
        s = s.replace(from, to);
      }
      return { contents: s, loader: 'ts' };
    });
  },
});
const AS_IT_WAS = swap('as-it-was', /src[\\/]gpu[\\/]fluid[\\/]constants\.ts$/, [
  ['export const SEALED_TENSION = 4;', 'export const SEALED_TENSION = 1;'],
]);
/*
  The bottle's three controls, each one constant of src/gpu/fluid/bottle.ts put where the fault was. They are one
  file's lines, and the helper above answers a file's load with the first plugin that names it, so a lab takes one
  of these and never two.
*/
const BOTTLE_TS = /src[\\/]gpu[\\/]fluid[\\/]bottle\.ts$/;
const RIM_OPEN = swap('rim-open', BOTTLE_TS, [['export const BOTTLE_RIM = 0.001;', 'export const BOTTLE_RIM = 1;']]);
const NO_BOTTLE = swap('no-bottle', BOTTLE_TS, [['export const BOTTLE_UPRIGHT = 0.9;', 'export const BOTTLE_UPRIGHT = 2;']]);
const NO_CAP = swap('no-cap', BOTTLE_TS, [['export const BOTTLE_S_MOST = 150;', 'export const BOTTLE_S_MOST = 1e9;']]);
/*
  The lip-open control takes out the one line by which lipShare (carry.ts)
  shuts the rim to oil on a sealed dish, so the lamp's wax meets the open
  dish's lip and has to be seen leaving. The line returned `true` while the
  lip was a yes or no; PLAN 19ak-63 d-5 (#2014, 12-23) made lipShare the
  share of the outflow the lip lets over, an f32, and the same line now
  returns 0.0. Its old text matched nothing, so on the Mac the bundle died in
  esbuild before the lamp was laid ("found 0 of 1 of its line"), which is a
  check fault and not a reading. Only the returned value changed; the
  control still removes the same seal.
*/
const LIP_OPEN = swap('lip-open', /src[\\/]gpu[\\/]wgsl[\\/]fluid[\\/]carry\.ts$/, [['if (A.a.x > 0.5) { return 0.0; }', '']]);
/*
  The guard's line as mixUpdate writes it now. It was a select between the
  open dish's -0.25..1.25 and the sealed bottle's ±8 (A.b.y the sealed flag)
  until PLAN 47p-7c-2w-d-3d gave the open dish ±8 too and made it one line;
  the control still puts the old -0.25..1.25 back, now for both, which is the
  same plate here (the lamp is sealed). Its old text no longer matched, so the
  check threw before it measured anything (found on the Air 12-16, 19ak-63 d,
  at 6728099 and at main alike).

  The line now stands three times in oil.ts: mixUpdate's (the Cahn-Hilliard
  pass), mixPhase's own copy that #1977 (PLAN 38c-1) added for the pull-only
  pass, and a comment above mixPhase that quotes it. Since that merge the swap
  found 3 of 1 and threw before the lamp was laid (read on the Air 12-23 at
  b2ca18b, flat and curved dish alike; lavaround red since deploy 2055). The
  control now names both live guards by the line under each, so it still puts
  the old -0.25..1.25 back wherever the oil is clamped, whichever pass
  filmDrain.ts runs (mixUpdate on open.mix or open.oil, mixPhase on
  open.oilPull), and leaves the comment alone.
*/
const GUARD = swap('guard', /src[\\/]gpu[\\/]wgsl[\\/]fluid[\\/]oil\.ts$/, [
  ['  let g = vec2f(-8.0, 8.0);\n  let c = select(', '  let g = vec2f(-0.25, 1.25);\n  let c = select('],
  ['    let g = vec2f(-8.0, 8.0);\n    c = clamp(', '    let g = vec2f(-0.25, 1.25);\n    c = clamp('],
]);

const gpuErrors = [];
async function inLab(opts, bodies = SMALL_LAY, { n = N, seconds = SECONDS, rate = 30, tension = 1, every = EVERY } = {}) {
  const lab = await openLab(opts);
  lab.page.on('console', (m) => { if (/gpu error|device lost|validation/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
  try {
    await lab.page.evaluate(layLamp, { N: n, bodies, rate, tension });
    const t = [];
    for (let sec = 0; sec <= seconds; sec += every) t.push({ sec, ...(await lab.page.evaluate(readLamp, { steps: sec ? Math.round(every * rate) : 0, part: PART })) });
    return t;
  } finally {
    await lab.close();
  }
}

/** In the page: the look's settings as the app hands them to the solver, and its wax laid as the app lays it. */
async function layLamp({ N, bodies, rate, tension }) {
  // The lab's list is the one lavaLampCell reads, so the oil and its dye both go where these say.
  if (bodies) lab.lavaBodies.splice(0, lab.lavaBodies.length, ...bodies);
  const look = lab.look('lava-lamp').settings;
  /*
    The wax's own thickness, as lavacycle and lavawax already hand it over. This
    line was written (27f-9q, #866) before the look carried an Oil Thickness;
    38w-31 (#954) gave it paraffin's 0.32 (about 9 mm²/s) and taught the other
    two checks to pass it, and this one went on running the solver's default
    oil, OIL_THICKNESS, about 50 mm²/s, five and a half times thicker than the
    lamp's wax. That oil creeps: in two minutes it neither reaches the lip nor
    packs against the wall, so both meters read nothing (lip 0.66%, guard
    0.04% on deploy 1053) and the bodies never had time to round (0.552). It
    was measuring another lamp. Thrown on, like lavacycle's, if the look stops
    carrying a number, so the check cannot drift back onto the default.
  */
  // The look's own dial when `tension` is null (line 9); thrown on if the look stops carrying one, as its thickness is.
  if (tension == null && !Number.isFinite(look.oilTension)) throw new Error(`lavaround: Lava Lamp's Oil Tension is ${look.oilTension}, not a number`);
  if (!Number.isFinite(look.oilThickness)) throw new Error(`lavaround: Lava Lamp's Oil Thickness is ${look.oilThickness}, not a number`);
  const WAX = lab.dyeOf([0.86, 0.08, 0.24]);
  const visc = look.viscosity === 'thick' ? 1.5 : 0.5;
  const sh = Math.max(0, Math.min(1, look.sharpness ?? 0)), tu = Math.max(0, Math.min(1, look.turbulenceScale));
  // A step each 1/rate s; the look's own clock keeps its pace, so a step of half the real seconds moves it half as far.
  window.__lamp = { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, plateUpright: look.plateUpright, solutalBuoyancy: look.solutalBuoyancy,
    gravityX: 0, gravityY: -1, gravityReach: 0.3, dt: 0.00133 * 30 / rate, magnetSeconds: 1 / rate, heatDecay: look.heatDecay, currentBuoy: look.buoyancy * 0.3, maxCurrent: 0.3,
    doubleDiffusion: look.doubleDiffusion, oilTension: tension ?? look.oilTension, oilBodies: look.oilBodies, oilWeight: look.oilWeight, oilThickness: look.oilThickness,
    advection: look.advection, diff: look.diffusionRate ?? 0, damping: look.damping || 0.99, visc, nu: visc * 0.0001,
    sharpness: sh * (0.225 - 0.09 * sh), turbScale: tu * (1 + 3 * tu ** 3), turbDetail: Math.round(look.turbulenceDetail ?? 3),
    platePressure: look.platePressure ?? 0.4 };
  await lab.create(N);
  const s = lab.solver();
  for (let k = 0; k < 120 && !s.sealReady(); k++) await new Promise((q) => setTimeout(q, 250));
  if (!s.sealReady()) throw new Error('lavaround: the sealed bottle never readied');
  await lab.step(1, window.__lamp);
  for (const b of lab.lavaBodies) s.addMix(b.x, b.y, b.r, { oil: 1 });
  const L = 192, d = new Array(L * L * 4).fill(0);
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
    const c = lab.lavaLampCell((i + 0.5) / L, (j + 0.5) / L, L);
    if (c.dye > 0) { const k = (j * L + i) * 4; d[k] = WAX[0] * c.dye; d[k + 1] = WAX[1] * c.dye; d[k + 2] = WAX[2] * c.dye; d[k + 3] = c.dye; }
  }
  lab.addDye(d); lab.flush();
}

/** In the page: step, then read the oil: Σc over the grid and over the disc, and the bodies' roundness. */
async function readLamp({ steps, part }) {
  if (steps) await lab.step(steps, window.__lamp);
  const mix = await lab.chemistry('mix'), m = mix.n;
  const C = (i, j) => (i < 0 || j < 0 || i >= m || j >= m) ? 0 : mix.data[(j * m + i) * 4];
  const inDisc = (i, j) => Math.hypot((i + 0.5) / m - 0.5, (j + 0.5) / m - 0.5) <= 0.5;
  let grid = 0, disc = 0;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const c = C(i, j); grid += c; if (inDisc(i, j)) disc += c; }
  // Bodies: cells over half oil, joined by their edges, inside the disc.
  const lbl = new Int32Array(m * m).fill(-1);
  let nl = 0;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    if (lbl[j * m + i] >= 0 || C(i, j) <= 0.5 || !inDisc(i, j)) continue;
    const st = [j * m + i]; lbl[j * m + i] = nl;
    while (st.length) {
      const q = st.pop(), x = q % m, y = (q / m) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= m || Y >= m) continue;
        const r = Y * m + X;
        if (lbl[r] < 0 && C(X, Y) > 0.5 && inDisc(X, Y)) { lbl[r] = nl; st.push(r); }
      }
    }
    nl++;
  }
  // Each body owns the three cells round it, where its edge's gradient lies.
  let own = lbl;
  for (let it = 0; it < 3; it++) {
    const nx = own.slice();
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      if (own[j * m + i] >= 0) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = i + dx, Y = j + dy;
        if (X < 0 || Y < 0 || X >= m || Y >= m) continue;
        if (own[Y * m + X] >= 0) { nx[j * m + i] = own[Y * m + X]; break; }
      }
    }
    own = nx;
  }
  const A = new Float64Array(nl), P = new Float64Array(nl);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const l = own[j * m + i];
    if (l < 0) continue;
    A[l] += Math.min(1, Math.max(0, C(i, j)));
    P[l] += Math.hypot(0.5 * (C(i + 1, j) - C(i - 1, j)), 0.5 * (C(i, j + 1) - C(i, j - 1)));
  }
  let wr = 0, wa = 0, bodies = 0;
  for (let l = 0; l < nl; l++) {
    if (A[l] < 20) continue;
    wr += Math.min(1, 4 * Math.PI * A[l] / (P[l] * P[l])) * A[l]; wa += A[l]; bodies++;
  }
  // Line 9's parts: the bodies that hold `part` of the wax or more each, so that specks are not counted.
  let parts = 0;
  for (let l = 0; l < nl; l++) if (A[l] >= 20 && A[l] >= part * wa) parts++;
  // And each body's share of the wax, largest first, in thousandths, for the table line 9 prints.
  const shares = [...A].filter((a) => a >= 20).sort((a, b) => b - a).slice(0, 8).map((a) => Math.round(1000 * a / wa));
  return { grid, disc, round: wa ? wr / wa : 0, bodies, parts, shares };
}

const f3 = (v) => v.toFixed(3);
const meanRound = (t, from = FROM) => { const r = t.filter((x) => x.sec >= from); return r.reduce((a, x) => a + x.round, 0) / r.length; };
const worstOf = (t) => Math.max(...t.map((x) => Math.abs(x.disc / t[0].disc - 1)));
const now = await inLab({ tag: 'now' });
const wasRun = await inLab({ plugins: [AS_IT_WAS], tag: 'as-it-was' });
const lip = await inLab({ plugins: [LIP_OPEN], tag: 'lip-open' });
const guard = await inLab({ plugins: [GUARD], tag: 'guard' });
const app = await inLab({ tag: 'app-lay' }, null);
const appWas = await inLab({ plugins: [AS_IT_WAS], tag: 'app-lay-as-it-was' }, null);
const rim = await inLab({ plugins: [RIM_OPEN], tag: 'rim-open' });
const SIXTY = { n: APP_N, seconds: APP_SECONDS, rate: 60 }, THIRTY = { n: APP_N, seconds: APP_SECONDS, rate: 30 };
const big = await inLab({ tag: 'app-grid' }, null, SIXTY);
const bigCells = await inLab({ plugins: [NO_BOTTLE], tag: 'app-grid-no-bottle' }, null, SIXTY);
const slow = await inLab({ tag: 'app-grid-thirty' }, null, THIRTY);
const slowFree = await inLab({ plugins: [NO_CAP], tag: 'app-grid-thirty-no-cap' }, null, THIRTY);
const PLAYED = { n: APP_N, seconds: PLAYED_SECONDS, rate: 60, every: PLAYED_EVERY };
const played = await inLab({ tag: 'played' }, null, { ...PLAYED, tension: null });
const top = await inLab({ tag: 'played-at-the-top' }, null, PLAYED);

// 1.
{
  const laid = now[0].disc, worst = Math.max(...now.map((x) => Math.abs(x.disc / laid - 1)));
  check('the lamp keeps its oil: Σc over the disc within 0.1% of the laid wax at every reading for two minutes', laid > 100 && worst <= 0.001,
    `laid ${laid.toFixed(0)}, worst ${(100 * worst).toFixed(3)}%, at the end ${now.at(-1).disc.toFixed(0)}`);
}
// 2.
{
  const lost = 1 - lip.at(-1).disc / lip[0].disc;
  check('a meter that sees a leak: with the lip open again the disc has lost 2% or more of its oil by the end', lost >= 0.02, `lost ${(100 * lost).toFixed(2)}%`);
}
// 3.
{
  const lost = 1 - guard.at(-1).grid / guard[0].grid;
  check('and one that sees oil destroyed: with the guard back at -0.25..1.25, Σc over the grid has fallen 0.3% or more by the end', lost >= 0.003, `fell ${(100 * lost).toFixed(2)}%`);
}
// 4.
{
  const r = meanRound(now), w = meanRound(wasRun);
  check(`the wax holds round: the bodies' area-weighted roundness, averaged from ${FROM} s, is 0.72 or more and 0.12 or more above the tension it had`, r >= 0.72 && r - w >= 0.12,
    `${f3(r)} against ${f3(w)}`);
}
// 5.
{
  const laid = app[0].disc, worst = Math.max(...app.map((x) => Math.abs(x.disc / laid - 1))), r = meanRound(app), w = meanRound(appWas);
  check(`and with the wax the look is laid with (lib/oilLay.ts LAVA_BODIES) it keeps its oil within 0.1% and is 0.12 or more rounder than at the tension it had`,
    laid > 2 * now[0].disc && worst <= 0.001 && r - w >= 0.12, `laid ${laid.toFixed(0)}, worst ${(100 * worst).toFixed(3)}%; ${f3(r)} against ${f3(w)}`);
}
// 6.
{
  const lost = 1 - rim.at(-1).disc / rim[0].disc;
  check('the rim is glass: with the cells past a bottle\'s rim given their whole mobility again, the disc has lost 2% or more of its oil by the end', lost >= 0.02, `lost ${(100 * lost).toFixed(2)}%`);
}
// 7.
{
  const laid = big[0].disc, worst = worstOf(big), r = meanRound(big, APP_FROM), c = meanRound(bigCells, APP_FROM);
  check(`at the app's grid, ${APP_N}² stepped each 1/60 s, the look's own lay keeps its oil within 0.1% for ${APP_SECONDS} s and from ${APP_FROM} s is 0.2 or more rounder than with the bottle taken out`,
    laid > 8 * now[0].disc && worst <= 0.001 && r - c >= 0.2, `laid ${laid.toFixed(0)}, worst ${(100 * worst).toFixed(3)}%; ${f3(r)} against ${f3(c)}`);
}
// 8.
{
  const worst = worstOf(slow), lost = 1 - slowFree.at(-1).disc / slowFree[0].disc;
  check(`a step carries so much: at ${APP_N}² stepped each 1/30 s the lamp keeps its oil within 0.1% for ${APP_SECONDS} s, and with the cap off it has lost a fifth or more`,
    slow[0].disc > 8 * now[0].disc && worst <= 0.001 && lost >= 0.2, `worst ${(100 * worst).toFixed(3)}%; cap off lost ${(100 * lost).toFixed(2)}%`);
}
// 9.
{
  const free = (t) => t.filter((x) => x.sec >= FROM && x.parts >= 2).length, all = played.filter((x) => x.sec >= FROM).length;
  const worst = worstOf(played), p = free(played), stiff = free(top);
  check(`as it is played, on its own Oil Tension and lay at ${APP_N}² and sixty steps a second, the lamp keeps its oil within 0.1% for ${PLAYED_SECONDS} s and its wax lets go: read each second from ${FROM} s, a blob of ${1000 * PART} thousandths of the wax or more is free at a fifth or more of the readings, and at under a twentieth at the dial's top`,
    played[0].disc > 8 * now[0].disc && all >= 40 && worst <= 0.001 && 5 * p >= all && 20 * stiff < all, `worst ${(100 * worst).toFixed(3)}%; ${p} of ${all} readings, ${stiff} at the top`);
}
check('no GPU validation errors', gpuErrors.length === 0, gpuErrors.slice(0, 3).join(' | '));
console.log(`\nevery ${EVERY} s, the bodies' roundness (bodies):\nnow:        ${now.map((x) => `${x.round.toFixed(2)}(${x.bodies})`).join(' ')}\nas it was:  ${wasRun.map((x) => `${x.round.toFixed(2)}(${x.bodies})`).join(' ')}`);
console.log(`the disc's oil:\nnow:        ${now.map((x) => x.disc.toFixed(0)).join(' ')}\nlip open:   ${lip.map((x) => x.disc.toFixed(0)).join(' ')}\nthe grid's, guard back: ${guard.map((x) => x.grid.toFixed(0)).join(' ')}`);
console.log(`rim open:   ${rim.map((x) => x.disc.toFixed(0)).join(' ')}`);
const freeAt = (t) => t.map((x) => (x.parts > 9 ? '+' : String(x.parts))).join('');
const loose = (t) => t.filter((x) => x.bodies > 1).map((x) => `${x.sec}:${x.shares.join('/')}`).join('  ');
console.log(`at ${APP_N}² and sixty, each second, the bodies of ${1000 * PART} thousandths of the wax or more:\nas played:  ${freeAt(played)}\nat the top: ${freeAt(top)}`);
console.log(`where there is more than one body, the second and each body's thousandths of the wax, largest first:\nas played:  ${loose(played)}\nat the top: ${loose(top)}`);
const row = (t) => t.map((x) => `${x.round.toFixed(2)}(${x.bodies}) ${x.disc.toFixed(0)}`).join(' | ');
console.log(`\nat ${APP_N}², every ${EVERY} s, roundness (bodies) and the disc's oil:\n1/60 s:            ${row(big)}\n1/60 s, no bottle: ${row(bigCells)}\n1/30 s:            ${row(slow)}\n1/30 s, no cap:    ${row(slowFree)}`);

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
